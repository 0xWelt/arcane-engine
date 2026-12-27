use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use ring::digest::{SHA256, digest};
use serde_json::{Value, json};
use std::{env, fs, path::PathBuf};

fn hash(bytes: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(digest(&SHA256, bytes))
}

fn main() {
    // Pin only the approved texts, never ship a copy of the library in the executable.
    let mut pins = json!({});
    let mut edition = String::new();
    for (name, file) in [
        (
            "general",
            ".agents/skills/arcane-engine/references/interpretation.md",
        ),
        ("zhouyi", ".agents/skills/zhouyi/SKILL.md"),
        ("tarot", ".agents/skills/tarot/SKILL.md"),
        ("hexagrams", "src/systems/zhouyi/data/hexagrams.json"),
        ("cards", "src/systems/tarot/data/cards.json"),
    ] {
        println!("cargo:rerun-if-changed=../{file}");
        let text = fs::read_to_string(format!("../{file}"))
            .unwrap()
            .replace("\r\n", "\n");
        edition.push_str(&hash(text.as_bytes()));
        if matches!(name, "hexagrams" | "cards") {
            let data: Value = serde_json::from_str(&text).unwrap();
            for row in data[name].as_array().unwrap() {
                let fields: &[&str] = if name == "cards" {
                    &[
                        "waiteUpright",
                        "waiteReversed",
                        "waiteAdditionalUpright",
                        "waiteAdditionalReversed",
                    ]
                } else {
                    &["statement", "tuan", "daXiang", "lines", "xiaoXiang", "yong"]
                };
                for &field in fields {
                    let mut pin = |value: &Value| {
                        if value.is_string() {
                            let key = hash(value.to_string().as_bytes());
                            pins[key] = json!(name);
                        }
                    };
                    match &row[field] {
                        Value::Array(values) => values.iter().for_each(pin),
                        Value::Object(item) => {
                            pin(&item["text"]);
                            pin(&item["xiang"]);
                        }
                        value => pin(value),
                    }
                }
            }
        } else {
            pins[name] = json!(hash(text.as_bytes()));
        }
    }
    println!(
        "cargo:rustc-env=EDITION=native-v1-{}",
        hash(edition.as_bytes())
    );
    fs::write(
        PathBuf::from(env::var("OUT_DIR").unwrap()).join("pins.json"),
        pins.to_string(),
    )
    .unwrap();
}
