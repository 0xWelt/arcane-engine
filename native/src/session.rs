use crate::{
    Config, Result,
    crypto::{Key, secret},
    readings::Readings,
};
use serde_json::{Value, json};
use std::{
    collections::HashSet,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

const PROTOCOL: &str = "arcane-native-v1";
const SCOPE: &str = "session-with-questions";
const EDITION: &str = env!("EDITION");

struct Channel {
    peer: String,
    public: String,
    key: Key,
    activation: Option<String>,
    earliest: Instant,
    receipt: String,
    announced: bool,
}
struct Waiter {
    handle: String,
    last: Instant,
}
pub(crate) struct Session {
    pub(crate) config: Config,
    expires: u64,
    deadline: Instant,
    idle: Instant,
    closed: bool,
    channel: Option<Channel>,
    control: Key,
    waiter: Option<Waiter>,
    records: Readings,
    used: HashSet<String>,
}

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
fn field<'a>(body: &'a Value, name: &str) -> Result<&'a str> {
    body[name].as_str().ok_or("MISSING_FIELD")
}

impl Session {
    pub(crate) fn new(config: Config, token: &str) -> Result<Self> {
        let lifetime = Duration::from_secs(config.seconds);
        Ok(Self {
            expires: now() + config.seconds * 1000,
            deadline: Instant::now() + lifetime,
            idle: Instant::now() + Duration::from_secs(300),
            closed: false,
            config,
            control: Key::control(token)?,
            channel: None,
            waiter: None,
            records: Readings::default(),
            used: HashSet::new(),
        })
    }
    pub(crate) fn done(&self) -> bool {
        self.closed
            || now() >= self.expires
            || Instant::now() >= self.deadline.min(self.idle)
            || self
                .waiter
                .as_ref()
                .is_some_and(|w| w.last.elapsed() >= Duration::from_secs(90))
    }
    fn waiting(&self) -> bool {
        self.waiter
            .as_ref()
            .is_some_and(|w| w.last.elapsed() < Duration::from_secs(3))
    }
    fn remember(&mut self, iv: &str) -> Result<()> {
        if self.used.len() >= 50000 || !self.used.insert(iv.to_owned()) {
            return Err("REPLAY");
        }
        Ok(())
    }

    // Separate, random control key only ever travels over private process pipes.
    pub(crate) fn agent(&mut self, packet: &Value) -> Result<Value> {
        let body = self.control.open("control", packet)?;
        let iv = field(packet, "iv")?;
        self.remember(iv)?;
        let response = self
            .command(&body)
            .unwrap_or_else(|error| json!({"error":error}));
        self.control.seal(&format!("control {iv}"), &response)
    }

    fn command(&mut self, body: &Value) -> Result<Value> {
        let waiting = self.waiting();
        match field(body, "op")? {
            "reuse" => {
                if body["agent"] != self.config.agent
                    || body["origin"] != self.config.origin
                    || body["edition"] != EDITION
                    || body["version"] != env!("CARGO_PKG_VERSION")
                {
                    return Err("OTHER_SESSION");
                }
                Ok(json!({"reused":true,"waiting":waiting,"expires":self.expires}))
            }
            "poll" => {
                let handle = field(body, "handle")?;
                if waiting && self.waiter.as_ref().is_some_and(|w| w.handle != handle) {
                    return Err("BUSY");
                }
                self.waiter = Some(Waiter {
                    handle: handle.to_owned(),
                    last: Instant::now(),
                });
                if let Some(link) = self.channel.as_ref()
                    && !link.announced
                {
                    return Ok(json!({"receipt":link.receipt,"expires":self.expires}));
                }
                Ok(json!({"next":self.records.next(),"expires":self.expires}))
            }
            "ack" | "release" => {
                if self
                    .waiter
                    .as_ref()
                    .is_none_or(|w| body["handle"] != w.handle)
                {
                    return Err("STALE_WAIT");
                }
                if body["op"] == "release" {
                    self.waiter.as_mut().unwrap().last = Instant::now() - Duration::from_secs(3);
                } else if let Some(link) = self.channel.as_mut()
                    && !link.announced
                    && body["receipt"] == link.receipt
                {
                    link.announced = true;
                } else {
                    self.records.ack(field(body, "id")?)?;
                }
                Ok(json!({"ok":true}))
            }
            "cancel" => {
                self.closed = true;
                Ok(json!({"closed":true}))
            }
            "reply" => self.records.reply(field(body, "id")?, field(body, "text")?),
            "status" => {
                let id = field(body, "id")?;
                let status = self.records.status(id, waiting)?;
                Ok(
                    json!({"id":id,"received":status["received"],"answered":!status["answer"].is_null()}),
                )
            }
            _ => Err("BAD_COMMAND"),
        }
    }

    fn hello(&mut self, body: &Value) -> Result<Value> {
        let nonce = field(body, "nonce")?;
        let peer = field(body, "publicKey")?;
        if nonce.len() != 36
            || !nonce.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-')
            || body["version"] != PROTOCOL
            || body["edition"] != EDITION
            || peer.len() != 87
        {
            return Err("INCOMPATIBLE");
        }
        if let Some(expected) = body.get("resume")
            && self.channel.as_ref().is_none_or(|link| {
                link.activation.is_none() || expected != &link.public || peer != link.peer
            })
        {
            return Err("OTHER_SESSION");
        }
        if let Some(link) = self.channel.as_ref() {
            if link.peer != peer {
                // Two independent candidates during discovery have no safe tie breaker.
                // An already activated pair remains exclusive, even on a reload.
                if link.activation.is_none() {
                    self.closed = true;
                }
                return Err("OTHER_SESSION");
            }
        } else {
            let (public, key) = Key::agree(peer, &self.config.origin)?;
            self.channel = Some(Channel {
                peer: peer.to_owned(),
                public,
                key,
                activation: None,
                earliest: Instant::now() + Duration::from_millis(3400),
                receipt: secret()?,
                announced: false,
            });
        }
        let link = self.channel.as_ref().unwrap();
        let waiting = self.waiting() && link.announced && Instant::now() >= link.earliest;
        let payload = json!({
            "version": PROTOCOL,
            "edition": EDITION,
            "agent": self.config.agent,
            "active": link.activation.is_some(),
            "expires": self.expires,
            "waiting": waiting
        });
        let proof = link.key.seal(&format!("hello {nonce}"), &payload)?;
        Ok(json!({"publicKey":link.public,"proof":proof}))
    }

    pub(crate) fn browser(&mut self, path: &str, packet: &Value) -> Result<Value> {
        if path == "/hello" {
            return self.hello(packet);
        }
        let body = self
            .channel
            .as_ref()
            .ok_or("UNPAIRED")?
            .key
            .open(&format!("request {path}"), packet)?;
        let iv = field(packet, "iv")?;
        self.remember(iv)?;
        let waiting = self.waiting();
        let link = self.channel.as_mut().unwrap();
        let result = if path == "/activate" {
            if !waiting
                || !link.announced
                || Instant::now() < link.earliest
                || link.activation.is_some()
                || body != json!({"version":PROTOCOL,"scope":SCOPE,"edition":EDITION})
            {
                return Err("INVALID_ACTIVATION");
            }
            link.activation = Some(iv.to_owned());
            json!({"version":PROTOCOL,"scope":SCOPE,"edition":EDITION,"ready":true})
        } else if path == "/disconnect"
            && (body.is_null()
                || link
                    .activation
                    .as_ref()
                    .is_some_and(|id| body["activation"] == *id))
        {
            self.closed = true;
            json!({"closed":true})
        } else if link.activation.is_none() {
            return Err("UNPAIRED");
        } else {
            match path {
                "/status" if body.is_null() => json!({"id":null,"waiting":waiting}),
                "/status" => self.records.status(field(&body, "id")?, waiting)?,
                "/reading" => self.records.accept(&body, waiting)?,
                _ => return Err("BAD_PATH"),
            }
        };
        self.idle = Instant::now() + Duration::from_secs(100);
        link.key.seal(&format!("response {path} {iv}"), &result)
    }
}
