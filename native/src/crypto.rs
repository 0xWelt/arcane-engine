use crate::Result;
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD as B64};
use ring::{
    aead, agreement, digest, hkdf,
    rand::{SecureRandom, SystemRandom},
};
use serde_json::{Value, json};

pub(crate) fn hash(bytes: &[u8]) -> String {
    B64.encode(digest::digest(&digest::SHA256, bytes))
}

fn random<const N: usize>() -> Result<[u8; N]> {
    let mut bytes = [0; N];
    SystemRandom::new()
        .fill(&mut bytes)
        .map_err(|_| "RNG_FAILED")?;
    Ok(bytes)
}
pub(crate) fn secret() -> Result<String> {
    Ok(B64.encode(random::<32>()?))
}
pub(crate) struct Key(aead::LessSafeKey);
impl Key {
    fn new(bytes: &[u8]) -> Result<Self> {
        let key = aead::UnboundKey::new(&aead::AES_256_GCM, bytes).map_err(|_| "BAD_KEY")?;
        Ok(Self(aead::LessSafeKey::new(key)))
    }

    pub(crate) fn control(token: &str) -> Result<Self> {
        Self::new(&B64.decode(token).map_err(|_| "BAD_SESSION")?)
    }

    pub(crate) fn agree(peer: &str, origin: &str) -> Result<(String, Self)> {
        let rng = SystemRandom::new();
        let algorithm = &agreement::ECDH_P256;
        let private =
            agreement::EphemeralPrivateKey::generate(algorithm, &rng).map_err(|_| "RNG_FAILED")?;
        let public = B64.encode(private.compute_public_key().map_err(|_| "BAD_KEY")?);
        let bytes = B64.decode(peer).map_err(|_| "BAD_PEER")?;
        if bytes.len() != 65 || bytes[0] != 4 {
            return Err("BAD_PEER");
        }
        let remote = agreement::UnparsedPublicKey::new(algorithm, bytes);
        let salt = hkdf::Salt::new(hkdf::HKDF_SHA256, b"arcane-engine/v2");
        let prk = agreement::agree_ephemeral(private, &remote, |bits| salt.extract(bits))
            .map_err(|_| "BAD_PEER")?;
        let context = format!("native-v1\n{origin}\n{peer}\n{public}");
        let mut key = [0; 32];
        prk.expand(&[context.as_bytes()], hkdf::HKDF_SHA256)
            .and_then(|okm| okm.fill(&mut key))
            .map_err(|_| "BAD_KEY")?;
        Ok((public, Self::new(&key)?))
    }

    pub(crate) fn seal(&self, context: &str, body: &Value) -> Result<Value> {
        let iv = random::<12>()?;
        let mut data = body.to_string().into_bytes();
        self.0
            .seal_in_place_append_tag(
                aead::Nonce::assume_unique_for_key(iv),
                aead::Aad::from(context.as_bytes()),
                &mut data,
            )
            .map_err(|_| "SEAL_FAILED")?;
        Ok(json!({"iv":B64.encode(iv),"data":B64.encode(data)}))
    }
    pub(crate) fn open(&self, context: &str, packet: &Value) -> Result<Value> {
        let decode = |name: &str| {
            B64.decode(packet[name].as_str().unwrap_or_default())
                .map_err(|_| "BAD_BOX")
        };
        let iv = decode("iv")?.try_into().map_err(|_| "BAD_NONCE")?;
        let mut data = decode("data")?;
        let clear = self
            .0
            .open_in_place(
                aead::Nonce::assume_unique_for_key(iv),
                aead::Aad::from(context.as_bytes()),
                &mut data,
            )
            .map_err(|_| "BAD_BOX")?;
        serde_json::from_slice(clear).map_err(|_| "BAD_JSON")
    }
}

#[test]
fn binds_route_and_session() {
    let key = Key::control(&secret().unwrap()).unwrap();
    let sealed = key.seal("/reading", &json!("fixture")).unwrap();
    assert_eq!(key.open("/reading", &sealed).unwrap(), "fixture");
    assert!(key.open("/reply", &sealed).is_err());
    assert!(
        Key::control(&secret().unwrap())
            .unwrap()
            .open("/reading", &sealed)
            .is_err()
    );
    assert!(Key::agree("invalid", "https://0xwelt.github.io").is_err());
}
