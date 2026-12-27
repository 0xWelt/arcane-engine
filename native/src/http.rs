use crate::{Config, Result, crypto::Key, output, session::Session};
use axum::{
    Json, Router,
    body::{Body, to_bytes},
    extract::{Request, State},
    http::{HeaderMap, Method, StatusCode},
    response::{IntoResponse, Response},
};
use hyper_util::rt::TokioIo;
use serde_json::{Value, json};
use std::{
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{
    net::{TcpListener, TcpStream},
    time::{sleep, timeout},
};

type Shared = Arc<Mutex<Session>>;
fn header<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    let mut values = headers.get_all(name).iter();
    let first = values.next()?.to_str().ok()?;
    values.next().is_none().then_some(first)
}
async fn handle(
    State(shared): State<Shared>,
    req: Request,
) -> std::result::Result<Response, StatusCode> {
    let (parts, body) = req.into_parts();
    let path = parts.uri.path();
    let control = path == "/control";
    let h = &parts.headers;
    let (origin, port) = {
        let guard = shared.lock().unwrap();
        (guard.config.origin.clone(), guard.config.port)
    };
    if header(h, "host") != Some(&format!("127.0.0.1:{port}"))
        || parts.uri.query().is_some()
        || if control {
            h.contains_key("origin")
        } else {
            header(h, "origin") != Some(&origin)
        }
        || !matches!(
            path,
            "/hello" | "/activate" | "/status" | "/reading" | "/disconnect" | "/control"
        )
    {
        return Err(StatusCode::FORBIDDEN);
    }
    let mut builder = Response::builder()
        .header("cache-control", "no-store")
        .header("connection", "close")
        .header("x-content-type-options", "nosniff");
    if !control {
        builder = builder
            .header("access-control-allow-origin", origin)
            .header("vary", "Origin");
        if parts.method == Method::OPTIONS {
            if header(h, "access-control-request-method") != Some("POST")
                || header(h, "access-control-request-headers")
                    .is_some_and(|s| !s.eq_ignore_ascii_case("content-type"))
            {
                return Err(StatusCode::FORBIDDEN);
            }
            if header(h, "access-control-request-private-network") == Some("true") {
                builder = builder.header("access-control-allow-private-network", "true");
            }
            return Ok(builder
                .status(204)
                .header("access-control-allow-methods", "POST")
                .header("access-control-allow-headers", "content-type")
                .body(Body::empty())
                .unwrap());
        }
    }
    let limit = match path {
        "/reading" => 262144,
        "/control" => 98304,
        _ => 2048,
    };
    if parts.method != Method::POST
        || header(h, "content-type") != Some("application/json")
        || h.contains_key("content-encoding")
        || h.contains_key("transfer-encoding")
        || header(h, "content-length")
            .and_then(|s| s.parse::<usize>().ok())
            .is_none_or(|n| n > limit)
    {
        return Err(StatusCode::BAD_REQUEST);
    }
    let bytes = timeout(Duration::from_secs(5), to_bytes(body, limit))
        .await
        .map_err(|_| StatusCode::REQUEST_TIMEOUT)?
        .map_err(|_| StatusCode::BAD_REQUEST)?;
    let packet: Value = serde_json::from_slice(&bytes).map_err(|_| StatusCode::BAD_REQUEST)?;
    let mut session = shared.lock().unwrap();
    if session.done() {
        return Err(StatusCode::GONE);
    }
    let result = if control {
        session.agent(&packet)
    } else {
        session.browser(path, &packet)
    };
    let value = match result {
        Ok(response) => response,
        Err(code @ ("OTHER_SESSION" | "INCOMPATIBLE")) => json!({"error":code}),
        Err(_) => return Err(StatusCode::BAD_REQUEST),
    };
    let mut response = Json(value).into_response();
    response
        .headers_mut()
        .extend(builder.headers_ref().unwrap().clone());
    Ok(response)
}

pub(crate) async fn serve(config: Config, token: &str) -> Result<()> {
    let listener = TcpListener::bind((std::net::Ipv4Addr::LOCALHOST, config.port))
        .await
        .map_err(|e| match e.kind() {
            std::io::ErrorKind::AddrInUse => "EADDRINUSE",
            _ => "BIND_FAILED",
        })?;
    let state = Arc::new(Mutex::new(Session::new(config, token)?));
    let router = Router::new().fallback(handle).with_state(state.clone());
    output(&json!({"bound":true}))?;
    let stop = async move {
        while !state.lock().unwrap().done() {
            sleep(Duration::from_millis(100)).await;
        }
    };
    // Responses use Connection: close. Do not let an idle client extend the deadline.
    tokio::select! {
        result = axum::serve(listener, router).into_future() => result.map_err(|_| "SERVER_FAILED"),
        () = stop => Ok(()),
    }
}

pub(crate) async fn request(port: u16, key: &Key, body: Value) -> Result<Value> {
    timeout(Duration::from_secs(3), async {
        let socket = TcpStream::connect((std::net::Ipv4Addr::LOCALHOST, port))
            .await
            .map_err(|_| "DISCONNECTED")?;
        let (mut client, connection) = hyper::client::conn::http1::handshake(TokioIo::new(socket))
            .await
            .map_err(|_| "BAD_SERVICE")?;
        tokio::spawn(connection);
        let packet = key.seal("control", &body)?;
        let req = hyper::Request::post("/control")
            .header("host", format!("127.0.0.1:{port}"))
            .header("content-type", "application/json")
            .body(Body::from(packet.to_string()))
            .unwrap();
        let res = client.send_request(req).await.map_err(|_| "NO_RESPONSE")?;
        if res.status() == StatusCode::GONE {
            return Err("CLOSED");
        }
        if res.status() != StatusCode::OK {
            return Err("BAD_SERVICE");
        }
        let bytes = to_bytes(Body::new(res.into_body()), 524288)
            .await
            .map_err(|_| "BAD_SERVICE")?;
        let reply = serde_json::from_slice(&bytes).map_err(|_| "BAD_RESPONSE")?;
        let data = key.open(
            &format!("control {}", packet["iv"].as_str().unwrap()),
            &reply,
        )?;
        if let Some(error) = data["error"].as_str() {
            return Err(match error {
                "BUSY" => "BUSY",
                "OTHER_SESSION" => "OTHER_SESSION",
                "UNKNOWN_ID" => "UNKNOWN_ID",
                "INVALID_REPLY" => "INVALID_REPLY",
                _ => "REJECTED",
            });
        }
        Ok(data)
    })
    .await
    .map_err(|_| "TIMEOUT")?
}
