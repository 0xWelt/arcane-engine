use crate::{Result, crypto::hash};
use serde_json::{Value, json};
use std::{
    collections::{HashMap, HashSet, VecDeque},
    sync::LazyLock,
};

static PINS: LazyLock<Value> = LazyLock::new(|| {
    serde_json::from_str(include_str!(concat!(env!("OUT_DIR"), "/pins.json"))).unwrap()
});

struct Entry {
    fingerprint: String,
    received: bool,
    answer: Option<String>,
}
#[derive(Default)]
pub(crate) struct Readings {
    entries: HashMap<String, Entry>,
    pending: VecDeque<Value>,
    sent: HashSet<String>,
}
impl Readings {
    pub(crate) fn accept(&mut self, body: &Value, waiting: bool) -> Result<Value> {
        let id = body["id"].as_str().ok_or("BAD_ID")?;
        let record = &body["reading"];
        if id.len() != 32
            || !id
                .bytes()
                .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
            || body.as_object().map(|o| o.len()) != Some(2)
            || record["schemaVersion"] != 1
            || record["detail"]["version"] != 1
            || !matches!(record["locale"].as_str(), Some("zh-Hans" | "en"))
            || !record["question"]
                .as_str()
                .is_some_and(|q| !q.trim().is_empty() && q.encode_utf16().count() <= 4096)
            || record.get("plainText").is_some()
        {
            return Err("BAD_RECORD");
        }
        let system = record["systemId"].as_str().ok_or("BAD_SYSTEM")?;
        let source = match system {
            "tarot" => "cards",
            "zhouyi" => "hexagrams",
            _ => return Err("BAD_SYSTEM"),
        };
        let fingerprint = hash(record.to_string().as_bytes());
        if let Some(entry) = self.entries.get(id) {
            if entry.fingerprint != fingerprint {
                return Err("CONFLICT");
            }
        } else {
            if !waiting {
                return Ok(json!({"waiting":false}));
            }
            if self.entries.len() >= 512 || self.pending.len() >= 32 {
                return Err("FULL");
            }
            let mut reading = record.clone();
            let guides = reading
                .as_object_mut()
                .unwrap()
                .remove("guidance")
                .ok_or("MISSING_GUIDANCE")?;
            if guides
                .as_object()
                .is_none_or(|o| o.keys().any(|n| n != "general" && n != system))
            {
                return Err("INVALID_GUIDANCE");
            }
            let mut guidance = json!({});
            // Queue entries are delivered strictly in order. A failed write retains the
            // entire head packet, so no later reference can precede its first text.
            let mut additions = HashSet::new();
            for name in ["general", system] {
                if let Some(value) = guides.get(name) {
                    let text = value.as_str().ok_or("INVALID_GUIDANCE")?;
                    if PINS[name] != hash(text.as_bytes()) {
                        return Err("INVALID_GUIDANCE");
                    }
                    if !self.sent.contains(name) {
                        guidance[name] = value.clone();
                        additions.insert(name.to_owned());
                    }
                } else if !self.sent.contains(name) {
                    return Err("MISSING_GUIDANCE");
                }
            }
            for group in ["citations", "support"] {
                let blocks = reading[group].as_array_mut().ok_or("BAD_TEXT")?;
                if group == "citations" && blocks.is_empty() {
                    return Err("MISSING_TEXT");
                }
                for block in blocks {
                    let reference = block["ref"].as_str().ok_or("BAD_REF")?.to_owned();
                    if PINS[&reference] != source {
                        return Err("BAD_REF");
                    }
                    let known = self.sent.contains(&reference) || additions.contains(&reference);
                    if let Some(text) = block.get("text") {
                        if !text.is_string() || hash(text.to_string().as_bytes()) != reference {
                            return Err("BAD_TEXT");
                        }
                        if known {
                            block.as_object_mut().unwrap().remove("text");
                        } else {
                            additions.insert(reference);
                        }
                    } else if !known {
                        return Err("MISSING_TEXT");
                    }
                }
            }
            self.sent.extend(additions);
            self.pending
                .push_back(json!({"id":id,"guidance":guidance,"reading":reading}));
            self.entries.insert(
                id.to_owned(),
                Entry {
                    fingerprint,
                    received: false,
                    answer: None,
                },
            );
        }
        Ok(json!({"accepted":id,"waiting":waiting}))
    }
    pub(crate) fn next(&self) -> Option<&Value> {
        self.pending.front()
    }
    pub(crate) fn ack(&mut self, id: &str) -> Result<()> {
        if self.next().is_none_or(|v| v["id"] != id) {
            return Err("STALE_ACK");
        }
        self.entries.get_mut(id).ok_or("BAD_ID")?.received = true;
        self.pending.pop_front();
        Ok(())
    }
    pub(crate) fn status(&self, id: &str, waiting: bool) -> Result<Value> {
        let entry = self.entries.get(id).ok_or("UNKNOWN_ID")?;
        Ok(json!({"id":id,"received":entry.received,"answer":entry.answer,"waiting":waiting}))
    }
    pub(crate) fn reply(&mut self, id: &str, text: &str) -> Result<Value> {
        let entry = self.entries.get_mut(id).ok_or("UNKNOWN_ID")?;
        if !entry.received || entry.answer.is_some() || text.trim().is_empty() || text.len() > 32768
        {
            return Err("INVALID_REPLY");
        }
        entry.answer = Some(text.to_owned());
        Ok(json!({"accepted":id}))
    }
}

#[test]
fn checks_texts_before_committing_and_orders_acknowledgments() {
    let mut records = Readings::default();
    let id = "a".repeat(32);
    let text = "潜龙勿用。";
    let mut packet = json!({"id":id,"reading":{
        "question":"fixture","schemaVersion":1,"detail":{"version":1},"locale":"en","systemId":"zhouyi",
        "guidance":{"general":include_str!("../../.agents/skills/arcane-engine/references/interpretation.md").replace("\r\n","\n"),"zhouyi":include_str!("../../.agents/skills/zhouyi/SKILL.md").replace("\r\n","\n")},
        "citations":[{"text":"edited","ref":hash(json!(text).to_string().as_bytes())}],"support":[]
    }});
    assert!(records.accept(&packet, true).is_err());
    packet["reading"]["citations"][0]["text"] = json!(text);
    assert_eq!(
        records.accept(&packet, false).unwrap(),
        json!({"waiting":false})
    );
    records.accept(&packet, true).unwrap();
    records.accept(&packet, true).unwrap();
    assert!(records.reply(&id, "too early").is_err());
    assert!(records.ack("other").is_err());
    records.ack(&id).unwrap();
    assert!(records.next().is_none());
    records.reply(&id, "first").unwrap();
    assert!(records.reply(&id, "second").is_err());
    packet["reading"]["question"] = json!("other");
    assert!(records.accept(&packet, true).is_err());
}
