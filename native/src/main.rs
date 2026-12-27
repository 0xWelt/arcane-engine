mod crypto;
mod http;
mod readings;
mod session;

use crypto::{Key, secret};
use http::request;
use serde_json::{Value, json};
use std::{
    env,
    io::{self, BufRead, BufReader, Read, Write},
    process::{Child, Command, Stdio},
    time::Duration,
};
use tokio::time::sleep;

type Result<T> = std::result::Result<T, &'static str>;
const VERSION: &str = env!("CARGO_PKG_VERSION");
const EDITION: &str = env!("EDITION");
struct Config {
    agent: String,
    origin: String,
    port: u16,
    seconds: u64,
}
fn number(s: &str) -> Result<u16> {
    s.parse::<u16>()
        .ok()
        .filter(|&v| v >= 1024 && v.to_string() == s)
        .ok_or("INVALID_PORT")
}

fn config(args: &[String]) -> Result<Config> {
    let (agent, options) = args.split_first().ok_or("MISSING_AGENT")?;
    if !matches!(agent.as_str(), "codex" | "claude-code" | "local") {
        return Err("INVALID_AGENT");
    }
    let (origin, port, seconds) = match options {
        [] => ("https://0xwelt.github.io".to_string(), 43124, 900),
        [flag, web, local, ttl] if flag == "--preview" => {
            let web = number(web)?;
            let port = number(local)?;
            let seconds = ttl
                .parse::<u64>()
                .ok()
                .filter(|v| (1..=900).contains(v))
                .ok_or("INVALID_TTL")?;
            if web == port || port == 43124 {
                return Err("INVALID_PORT");
            }
            (format!("http://127.0.0.1:{web}"), port, seconds)
        }
        _ => return Err("INVALID_OPTIONS"),
    };
    Ok(Config {
        agent: agent.clone(),
        origin,
        port,
        seconds,
    })
}
fn output(value: &Value) -> Result<()> {
    let mut out = io::stdout().lock();
    writeln!(out, "{value}")
        .and_then(|_| out.flush())
        .map_err(|_| "EPIPE")
}
fn input() -> Result<String> {
    let mut text = String::new();
    io::stdin()
        .take(33000)
        .read_to_string(&mut text)
        .map_err(|_| "INVALID_INPUT")?;
    if text.len() >= 33000 {
        return Err("TOO_LARGE");
    }
    Ok(text)
}

fn launch(args: &[String], token: &str) -> Result<Child> {
    let mut child = Command::new(env::current_exe().map_err(|_| "BAD_PATH")?)
        .arg("serve")
        .args(args)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "START_FAILED")?;
    writeln!(child.stdin.take().unwrap(), "{token}").map_err(|_| "START_FAILED")?;
    let mut line = String::new();
    BufReader::new(child.stdout.take().unwrap())
        .read_line(&mut line)
        .map_err(|_| "START_FAILED")?;
    if line.trim() == r#"{"bound":true}"# {
        return Ok(child);
    }
    let _ = child.wait();
    Err(if line.trim() == "EADDRINUSE" {
        "EADDRINUSE"
    } else {
        "START_FAILED"
    })
}
async fn stream(config: &Config, key: &Key, initial: Option<&str>) -> Result<()> {
    let handle = secret()?;
    let port = config.port;
    let mut first = true;
    loop {
        let poll = request(port, key, json!({"op":"poll","handle":handle})).await;
        let data = match poll {
            Err("DISCONNECTED") if !first => return Ok(()),
            Err("CLOSED") if !first => {
                // A control poll can race a browser disconnect during the final
                // 100 ms shutdown tick. A resumed waiter does not own the child.
                sleep(Duration::from_millis(150)).await;
                return Ok(());
            }
            other => other?,
        };
        if first {
            if let Some(token) = initial {
                output(
                    &json!({"session":token,"expires":data["expires"],"waiting":true,"version":VERSION,"edition":EDITION}),
                )?;
            }
            first = false;
        }
        let (line, ack) = if data["receipt"].is_string() {
            (
                json!({"stream":"ready"}),
                json!({"op":"ack","handle":handle,"receipt":data["receipt"]}),
            )
        } else if let Some(packet) = data["next"].as_object() {
            (
                data["next"].clone(),
                json!({"op":"ack","handle":handle,"id":packet["id"]}),
            )
        } else {
            sleep(Duration::from_millis(250)).await;
            continue;
        };
        if output(&line).is_err() {
            let _ = request(port, key, json!({"op":"release","handle":handle})).await;
            return Err("EPIPE");
        }
        request(port, key, ack).await.map_err(|_| "ACK_UNKNOWN")?;
    }
}

async fn run(args: &[String]) -> Result<()> {
    let (op, rest) = args.split_first().ok_or("MISSING_COMMAND")?;
    if op == "--version" && rest.is_empty() {
        return output(
            &json!({"version":VERSION,"edition":EDITION,"arch":env::consts::ARCH,"os":env::consts::OS}),
        );
    }
    if op == "connect" {
        let config = config(rest)?;
        let token = secret()?;
        let key = Key::control(&token)?;
        let mut child = launch(rest, &token)?;
        // Keep the service for recovery on EPIPE or an unknown acknowledgement.
        // On normal shutdown, do not report success before the listener has exited.
        stream(&config, &key, Some(&token)).await?;
        let status = child.wait().map_err(|_| "WAIT_FAILED")?;
        return if status.success() {
            Ok(())
        } else {
            Err("SERVER_FAILED")
        };
    }
    if op == "serve" {
        let config = config(rest)?;
        return http::serve(config, input()?.trim()).await;
    }
    let (id, rest) = match op.as_str() {
        "reply" | "status" => rest
            .split_first()
            .map(|(id, rest)| (id.as_str(), rest))
            .ok_or("MISSING_ID")?,
        "wait" | "cancel" | "reuse" => ("", rest),
        _ => return Err("INVALID_COMMAND"),
    };
    let config = config(rest)?;
    let data = input()?;
    let (token, text) = data.split_once('\n').unwrap_or((&data, ""));
    let key = Key::control(token.trim())?;
    let reuse = json!({
        "op":"reuse", "version":VERSION, "origin":config.origin,
        "agent":config.agent, "edition":EDITION
    });
    let info = request(config.port, &key, reuse).await?;
    match op.as_str() {
        "reuse" => output(&info),
        "wait" => stream(&config, &key, None).await,
        _ => output(&request(config.port, &key, json!({"op":op,"id":id,"text":text})).await?),
    }
}
#[tokio::main(flavor = "current_thread")]
async fn main() {
    let args: Vec<_> = env::args().skip(1).collect();
    if let Err(reason) = run(&args).await {
        if args.first().is_some_and(|a| a == "serve") {
            println!("{reason}")
        } else {
            eprintln!("{reason}")
        }
        std::process::exit(1)
    }
}

#[test]
fn restricts_preview() {
    for invalid in ["443", "65536", "043123", "127.0.0.1:4444", "43123?"] {
        assert!(number(invalid).is_err());
    }
    assert!(config(&["codex", "--preview", "43123", "43124", "900"].map(String::from)).is_err());
}
