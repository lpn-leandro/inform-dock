//! Ofertas gratuitas de jogos e chaves (Steam, Epic, GOG, Ubisoft, itch.io…).
//!
//! Duas fontes são consultadas e mescladas:
//! - Epic Games Store: API pública de promoções (somente jogos grátis agora).
//! - GamerPower: agrega giveaways ativos de várias lojas.
//!
//! O resultado é filtrado para ofertas resgatáveis em PC e ordenado pelo prazo.

use std::cmp::Ordering;
use std::collections::HashSet;
use std::sync::OnceLock;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::{AppError, AppResult};

const EPIC_ENDPOINT: &str = "https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=pt-BR&country=BR&allowCountries=BR";
const GAMERPOWER_ENDPOINT: &str = "https://www.gamerpower.com/api/giveaways?status=active";
const EPIC_STORE_PREFIX: &str = "https://store.epicgames.com/pt-BR/p/";
const USER_AGENT: &str = concat!("InformDock/", env!("CARGO_PKG_VERSION"));
const MAX_RESPONSE_BYTES: usize = 4 * 1024 * 1024;

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Giveaway {
    pub id: String,
    pub title: String,
    pub store: String,
    pub kind: String,
    pub url: String,
    pub ends_at: Option<String>,
    pub worth: Option<String>,
    pub description: Option<String>,
    pub image: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct Sources {
    pub epic: bool,
    pub gamerpower: bool,
}

#[derive(Debug, Serialize)]
pub struct GiveawaysPayload {
    pub items: Vec<Giveaway>,
    pub sources: Sources,
    pub warnings: Vec<String>,
}

#[derive(Debug, Deserialize)]
struct GamerPowerItem {
    id: u64,
    title: String,
    #[serde(default)]
    worth: String,
    #[serde(default)]
    thumbnail: String,
    #[serde(default)]
    description: String,
    #[serde(default)]
    open_giveaway_url: String,
    #[serde(rename = "type", default)]
    kind: String,
    #[serde(default)]
    platforms: String,
    #[serde(default)]
    end_date: String,
    #[serde(default)]
    status: String,
}

fn normalize_url(raw: &str) -> Option<String> {
    let value = raw.trim();
    if value.starts_with("https://") || value.starts_with("http://") {
        Some(value.to_string())
    } else {
        None
    }
}

fn none_if_empty(value: &str) -> Option<String> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

/// Converte `2026-12-29 23:59:00` em `2026-12-29T23:59` (ordenável como texto).
fn parse_gamerpower_date(raw: &str) -> Option<String> {
    let value = raw.trim();
    if value.as_bytes().get(10) != Some(&b' ') {
        return None;
    }
    let date = value.get(..10)?;
    let time = value.get(11..16)?;
    Some(format!("{date}T{time}"))
}

/// Converte um ISO completo em `AAAA-MM-DDTHH:MM`.
fn parse_iso_minute(raw: &str) -> Option<String> {
    let value = raw.trim();
    let bytes = value.as_bytes();
    if bytes.get(4) != Some(&b'-') || bytes.get(10) != Some(&b'T') {
        return None;
    }
    value.get(..16).map(str::to_string)
}

fn map_store(platforms: &str) -> Option<&'static str> {
    let lower = platforms.to_lowercase();
    if lower.contains("epic games store") {
        Some("epic")
    } else if lower.contains("steam") {
        Some("steam")
    } else if lower.contains("gog") {
        Some("gog")
    } else if lower.contains("ubisoft") {
        Some("ubisoft")
    } else if lower.contains("itch.io") {
        Some("itch")
    } else if lower.contains("battle.net")
        || lower.contains("microsoft store")
        || lower.contains("origin")
        || lower.contains("amazon games")
    {
        Some("other")
    } else {
        None
    }
}

fn map_kind(raw: &str) -> &'static str {
    match raw.trim().to_lowercase().as_str() {
        "game" => "game",
        "dlc" => "dlc",
        "early access" => "early_access",
        _ => "other",
    }
}

fn clean_title(raw: &str) -> String {
    let mut title = raw.trim().to_string();
    loop {
        let before = title.len();
        for suffix in [
            " Giveaway",
            " giveaway",
            " (Epic Games)",
            " (Steam)",
            " (itch.io)",
            " (itchio)",
            " (GOG)",
            " (Ubisoft)",
        ] {
            if let Some(stripped) = title.strip_suffix(suffix) {
                title = stripped.trim_end().to_string();
            }
        }
        if title.len() == before {
            break;
        }
    }
    title
}

/// Chave de comparação para evitar a mesma oferta vinda das duas fontes.
pub fn normalize_title(title: &str) -> String {
    let mut lower = title.to_lowercase();
    for noise in [
        "(epic games)",
        "(steam)",
        "steam key",
        "epic games",
        "giveaway",
    ] {
        lower = lower.replace(noise, " ");
    }
    lower
        .split_whitespace()
        .filter(|word| *word != "steam")
        .collect::<Vec<_>>()
        .join(" ")
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect()
}

/// Extrai apenas ofertas ativas, para PC e de lojas conhecidas.
pub fn parse_gamerpower(value: &Value) -> Vec<Giveaway> {
    let Some(array) = value.as_array() else {
        return Vec::new();
    };

    array
        .iter()
        .filter_map(|raw| {
            let item: GamerPowerItem = serde_json::from_value(raw.clone()).ok()?;
            if !item.status.eq_ignore_ascii_case("active") {
                return None;
            }
            if !item
                .platforms
                .split(',')
                .any(|platform| platform.trim().eq_ignore_ascii_case("PC"))
            {
                return None;
            }
            let store = map_store(&item.platforms)?;
            let url = normalize_url(&item.open_giveaway_url)?;
            let worth = none_if_empty(&item.worth).filter(|value| value != "N/A");
            Some(Giveaway {
                id: format!("gp:{}", item.id),
                title: clean_title(&item.title),
                store: store.to_string(),
                kind: map_kind(&item.kind).to_string(),
                url,
                ends_at: parse_gamerpower_date(&item.end_date),
                worth,
                description: none_if_empty(&item.description),
                image: normalize_url(&item.thumbnail),
            })
        })
        .collect()
}

fn epic_slug(element: &Value) -> Option<String> {
    if let Some(mappings) = element
        .pointer("/catalogNs/mappings")
        .and_then(Value::as_array)
    {
        for mapping in mappings {
            if mapping.get("pageType").and_then(Value::as_str) == Some("productHome")
                && let Some(slug) = mapping
                    .get("pageSlug")
                    .and_then(Value::as_str)
                    .filter(|slug| !slug.is_empty())
            {
                return Some(slug.to_string());
            }
        }
    }

    if let Some(slug) = element.get("productSlug").and_then(Value::as_str) {
        let clean = slug.split('/').next().unwrap_or(slug);
        if !clean.is_empty() && clean != "[]" {
            return Some(clean.to_string());
        }
    }

    element
        .get("urlSlug")
        .and_then(Value::as_str)
        .filter(|slug| !slug.is_empty())
        .map(str::to_string)
}

fn epic_image(element: &Value) -> Option<String> {
    let images = element.get("keyImages").and_then(Value::as_array)?;
    for preferred in ["Thumbnail", "OfferImageWide", "DieselStoreFrontWide"] {
        if let Some(url) = images
            .iter()
            .find(|image| image.get("type").and_then(Value::as_str) == Some(preferred))
            .and_then(|image| image.get("url"))
            .and_then(Value::as_str)
            .and_then(normalize_url)
        {
            return Some(url);
        }
    }
    images.iter().find_map(|image| {
        image
            .get("url")
            .and_then(Value::as_str)
            .and_then(normalize_url)
    })
}

/// Mantém apenas promoções gratuitas válidas agora (não as futuras).
pub fn parse_epic(value: &Value) -> Vec<Giveaway> {
    let Some(elements) = value
        .pointer("/data/Catalog/searchStore/elements")
        .and_then(Value::as_array)
    else {
        return Vec::new();
    };

    elements
        .iter()
        .filter_map(|element| {
            let title = element.get("title").and_then(Value::as_str)?.trim();
            if title.is_empty() || title.to_lowercase().contains("mystery game") {
                return None;
            }
            let price = element
                .pointer("/price/totalPrice/discountPrice")
                .and_then(Value::as_i64)
                .unwrap_or(-1);
            if price != 0 {
                return None;
            }
            let offer = element.pointer("/promotions/promotionalOffers/0/promotionalOffers/0")?;
            let ends_at = offer
                .get("endDate")
                .and_then(Value::as_str)
                .and_then(parse_iso_minute);

            let slug = epic_slug(element)?;
            let id = element
                .get("id")
                .and_then(Value::as_str)
                .map(|id| format!("epic:{id}"))
                .unwrap_or_else(|| format!("epic:{slug}"));

            Some(Giveaway {
                id,
                title: title.to_string(),
                store: "epic".to_string(),
                kind: "game".to_string(),
                url: format!("{EPIC_STORE_PREFIX}{slug}"),
                ends_at,
                worth: None,
                description: element
                    .get("description")
                    .and_then(Value::as_str)
                    .and_then(none_if_empty),
                image: epic_image(element),
            })
        })
        .collect()
}

fn compare_items(a: &Giveaway, b: &Giveaway) -> Ordering {
    match (&a.ends_at, &b.ends_at) {
        (Some(left), Some(right)) => left
            .cmp(right)
            .then_with(|| a.title.to_lowercase().cmp(&b.title.to_lowercase())),
        (Some(_), None) => Ordering::Less,
        (None, Some(_)) => Ordering::Greater,
        (None, None) => a.title.to_lowercase().cmp(&b.title.to_lowercase()),
    }
}

/// Mescla as fontes priorizando a Epic (link e datas oficiais) e remove duplicatas.
pub fn combine(epic: Vec<Giveaway>, gamerpower: Vec<Giveaway>) -> Vec<Giveaway> {
    let mut seen: HashSet<String> = epic
        .iter()
        .map(|item| normalize_title(&item.title))
        .filter(|key| !key.is_empty())
        .collect();
    let mut items = epic;
    for item in gamerpower {
        let key = normalize_title(&item.title);
        if key.is_empty() || seen.insert(key) {
            items.push(item);
        }
    }
    items.sort_by(compare_items);
    items
}

/// Remove ofertas cujo prazo já passou (as fontes às vezes mantêm itens antigos).
pub fn drop_expired(items: Vec<Giveaway>, today: &str) -> Vec<Giveaway> {
    items
        .into_iter()
        .filter(|item| match &item.ends_at {
            Some(ends_at) => ends_at.get(..10).is_none_or(|end| end >= today),
            None => true,
        })
        .collect()
}

/// Data atual em UTC no formato `AAAA-MM-DD` (sem dependência de calendário).
fn current_utc_date() -> String {
    let days = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| (duration.as_secs() / 86_400) as i64)
        .unwrap_or(0);
    let (year, month, day) = days_to_date(days);
    format!("{year:04}-{month:02}-{day:02}")
}

/// Algoritmo civil_from_days (Howard Hinnant) para converter dias desde 1970.
fn days_to_date(days: i64) -> (i64, u32, u32) {
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let day_of_era = z - era * 146_097;
    let year_of_era =
        (day_of_era - day_of_era / 1_460 + day_of_era / 36_524 - day_of_era / 146_096) / 365;
    let year = year_of_era + era * 400;
    let day_of_year = day_of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let month_part = (5 * day_of_year + 2) / 153;
    let day = (day_of_year - (153 * month_part + 2) / 5 + 1) as u32;
    let month = if month_part < 10 {
        month_part + 3
    } else {
        month_part - 9
    } as u32;
    (if month <= 2 { year + 1 } else { year }, month, day)
}

async fn fetch_json(client: &reqwest::Client, url: &str) -> Result<Value, String> {
    let response = client
        .get(url)
        .send()
        .await
        .map_err(|err| format!("falha de rede: {err}"))?
        .error_for_status()
        .map_err(|err| format!("resposta inválida: {err}"))?;
    if response
        .content_length()
        .is_some_and(|len| len > MAX_RESPONSE_BYTES as u64)
    {
        return Err("resposta grande demais".into());
    }
    let bytes = response
        .bytes()
        .await
        .map_err(|err| format!("falha ao ler resposta: {err}"))?;
    if bytes.len() > MAX_RESPONSE_BYTES {
        return Err("resposta grande demais".into());
    }
    serde_json::from_slice::<Value>(&bytes).map_err(|err| format!("JSON inválido: {err}"))
}

static HTTP_CLIENT: OnceLock<Result<reqwest::Client, String>> = OnceLock::new();

fn http_client() -> Result<&'static reqwest::Client, String> {
    HTTP_CLIENT
        .get_or_init(|| {
            reqwest::Client::builder()
                .user_agent(USER_AGENT)
                .timeout(Duration::from_secs(20))
                .build()
                .map_err(|err| err.to_string())
        })
        .as_ref()
        .map_err(Clone::clone)
}

#[tauri::command]
pub async fn giveaways_fetch() -> AppResult<GiveawaysPayload> {
    fetch_payload().await.map_err(AppError::Message)
}

/// Consulta as duas fontes em paralelo e mescla o resultado. Uma fonte fora do ar não
/// derruba a lista: a outra continua e o aviso vai em `warnings`.
pub async fn fetch_payload() -> Result<GiveawaysPayload, String> {
    let client = http_client()?.clone();
    let epic_client = client.clone();
    let gamerpower_client = client;

    let epic_task =
        tauri::async_runtime::spawn(async move { fetch_json(&epic_client, EPIC_ENDPOINT).await });
    let gamerpower_task = tauri::async_runtime::spawn(async move {
        fetch_json(&gamerpower_client, GAMERPOWER_ENDPOINT).await
    });

    let epic_result = epic_task
        .await
        .map_err(|err| format!("falha interna ao consultar a Epic: {err}"))?;
    let gamerpower_result = gamerpower_task
        .await
        .map_err(|err| format!("falha interna ao consultar a GamerPower: {err}"))?;

    let mut warnings = Vec::new();
    let epic_items = match epic_result {
        Ok(value) => {
            let items = parse_epic(&value);
            Some(items)
        }
        Err(err) => {
            warnings.push(format!(
                "Não foi possível consultar a Epic Games Store ({err})."
            ));
            None
        }
    };
    let gamerpower_items = match gamerpower_result {
        Ok(value) => Some(parse_gamerpower(&value)),
        Err(err) => {
            warnings.push(format!("Não foi possível consultar a GamerPower ({err})."));
            None
        }
    };

    if epic_items.is_none() && gamerpower_items.is_none() {
        return Err(
            "Não foi possível consultar as lojas. Verifique a conexão e tente de novo.".to_string(),
        );
    }

    let items = drop_expired(
        combine(
            epic_items.clone().unwrap_or_default(),
            gamerpower_items.clone().unwrap_or_default(),
        ),
        &current_utc_date(),
    );

    Ok(GiveawaysPayload {
        items,
        sources: Sources {
            epic: epic_items.is_some(),
            gamerpower: gamerpower_items.is_some(),
        },
        warnings,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn gamerpower_fixture() -> Value {
        json!([
            {
                "id": 1,
                "title": "Skull and Bones Deluxe Edition (Epic Games) Giveaway",
                "worth": "N/A",
                "thumbnail": "https://img.example/1.jpg",
                "description": "desc",
                "open_giveaway_url": "https://www.gamerpower.com/open/skull",
                "type": "Game",
                "platforms": "PC, Epic Games Store",
                "end_date": "2026-12-17 23:59:00",
                "status": "Active"
            },
            {
                "id": 2,
                "title": "Horn (Mobile) Giveaway",
                "worth": "N/A",
                "thumbnail": "",
                "description": "",
                "open_giveaway_url": "https://www.gamerpower.com/open/horn",
                "type": "Game",
                "platforms": "Android, iOS",
                "end_date": "N/A",
                "status": "Active"
            },
            {
                "id": 3,
                "title": "Expired Steam Thing",
                "worth": "",
                "thumbnail": "",
                "description": "",
                "open_giveaway_url": "https://example.com/expired",
                "type": "DLC",
                "platforms": "PC, Steam",
                "end_date": "2026-01-01 00:00:00",
                "status": "Expired"
            },
            {
                "id": 4,
                "title": "Everwind AW-51 Pack Steam Key Giveaway",
                "worth": "$5",
                "thumbnail": "https://img.example/4.jpg",
                "description": "pacote",
                "open_giveaway_url": "https://www.gamerpower.com/open/everwind",
                "type": "DLC",
                "platforms": "PC, Steam",
                "end_date": "N/A",
                "status": "Active"
            }
        ])
    }

    fn epic_fixture() -> Value {
        json!({
            "data": {
                "Catalog": {
                    "searchStore": {
                        "elements": [
                            {
                                "id": "zi-id",
                                "title": "Zi",
                                "description": "jogo de tanques",
                                "productSlug": "zi",
                                "urlSlug": "zi",
                                "offerType": "BASE_GAME",
                                "price": { "totalPrice": { "discountPrice": 0 } },
                                "promotions": {
                                    "promotionalOffers": [
                                        { "promotionalOffers": [
                                            {
                                                "startDate": "2026-12-07T16:00:00.000Z",
                                                "endDate": "2026-12-14T16:00:00.000Z"
                                            }
                                        ] }
                                    ],
                                    "upcomingPromotionalOffers": []
                                },
                                "catalogNs": {
                                    "mappings": [{ "pageType": "productHome", "pageSlug": "zi" }]
                                },
                                "keyImages": [
                                    { "type": "Thumbnail", "url": "https://img.example/zi.jpg" }
                                ]
                            },
                            {
                                "id": "paid-id",
                                "title": "Paid Game",
                                "productSlug": "paid",
                                "price": { "totalPrice": { "discountPrice": 1999 } },
                                "promotions": {
                                    "promotionalOffers": [
                                        { "promotionalOffers": [
                                            {
                                                "startDate": "2026-12-07T16:00:00.000Z",
                                                "endDate": "2026-12-14T16:00:00.000Z"
                                            }
                                        ] }
                                    ]
                                }
                            },
                            {
                                "id": "soon-id",
                                "title": "Soon",
                                "productSlug": "soon",
                                "price": { "totalPrice": { "discountPrice": 0 } },
                                "promotions": {
                                    "promotionalOffers": [],
                                    "upcomingPromotionalOffers": [
                                        { "promotionalOffers": [
                                            {
                                                "startDate": "2026-12-18T16:00:00.000Z",
                                                "endDate": "2026-12-25T16:00:00.000Z"
                                            }
                                        ] }
                                    ]
                                }
                            },
                            {
                                "id": "mystery-id",
                                "title": "Mystery Game 2 - Holiday Sale 2026",
                                "productSlug": null,
                                "urlSlug": "holidaysale-mysterygame2-2026",
                                "price": { "totalPrice": { "discountPrice": 0 } },
                                "promotions": {
                                    "promotionalOffers": [
                                        { "promotionalOffers": [
                                            {
                                                "startDate": "2026-12-10T16:00:00.000Z",
                                                "endDate": "2026-12-17T16:00:00.000Z"
                                            }
                                        ] }
                                    ]
                                }
                            }
                        ]
                    }
                }
            }
        })
    }

    #[test]
    fn keeps_only_active_pc_giveaways() {
        let items = parse_gamerpower(&gamerpower_fixture());

        assert_eq!(items.len(), 2);
        assert_eq!(items[0].id, "gp:1");
        assert_eq!(items[0].store, "epic");
        assert_eq!(items[0].kind, "game");
        assert_eq!(items[0].ends_at.as_deref(), Some("2026-12-17T23:59"));
        assert_eq!(items[1].id, "gp:4");
        assert_eq!(items[1].store, "steam");
        assert_eq!(items[1].kind, "dlc");
        assert_eq!(items[1].worth.as_deref(), Some("$5"));
        assert_eq!(items[1].ends_at, None);
    }

    #[test]
    fn keeps_only_current_free_epic_games() {
        let items = parse_epic(&epic_fixture());

        assert_eq!(items.len(), 1);
        let game = &items[0];
        assert_eq!(game.title, "Zi");
        assert_eq!(game.store, "epic");
        assert_eq!(game.kind, "game");
        assert_eq!(game.url, "https://store.epicgames.com/pt-BR/p/zi");
        assert_eq!(game.ends_at.as_deref(), Some("2026-12-14T16:00"));
        assert_eq!(game.image.as_deref(), Some("https://img.example/zi.jpg"));
    }

    #[test]
    fn merges_sources_without_duplicates() {
        let epic = parse_epic(&epic_fixture());
        let mut gamerpower = parse_gamerpower(&gamerpower_fixture());
        gamerpower.push(Giveaway {
            id: "gp:99".into(),
            title: "Zi (Epic Games) Giveaway".into(),
            store: "epic".into(),
            kind: "game".into(),
            url: "https://www.gamerpower.com/open/zi".into(),
            ends_at: None,
            worth: None,
            description: None,
            image: None,
        });

        let items = combine(epic, gamerpower);

        assert_eq!(items.len(), 3);
        assert_eq!(items[0].url, "https://store.epicgames.com/pt-BR/p/zi");
        assert!(
            items
                .iter()
                .all(|item| !item.title.contains("Skull") || item.store == "epic")
        );
    }

    #[test]
    fn sorts_by_deadline_and_puts_undated_last() {
        let items = combine(
            parse_epic(&epic_fixture()),
            parse_gamerpower(&gamerpower_fixture()),
        );

        assert_eq!(
            items
                .iter()
                .map(|item| item.id.as_str())
                .collect::<Vec<_>>(),
            vec!["epic:zi-id", "gp:1", "gp:4"]
        );
    }

    #[test]
    fn makes_titles_readable() {
        assert_eq!(clean_title("Rulebound (itch.io) Giveaway"), "Rulebound");
        assert_eq!(
            clean_title("Everwind AW-51 Pack Steam Key Giveaway"),
            "Everwind AW-51 Pack Steam Key"
        );
        assert_eq!(
            clean_title("Skull and Bones (Epic Games)"),
            "Skull and Bones"
        );
    }

    #[test]
    fn normalizes_titles_for_deduplication() {
        assert_eq!(
            normalize_title("Skull and Bones Deluxe Edition (Epic Games) Giveaway"),
            normalize_title("Skull and Bones Deluxe Edition")
        );
        assert_ne!(normalize_title("Zi"), normalize_title("Julai"));
    }

    #[test]
    fn parses_dates() {
        assert_eq!(
            parse_gamerpower_date("2026-12-29 23:59:00").as_deref(),
            Some("2026-12-29T23:59")
        );
        assert_eq!(parse_gamerpower_date("N/A"), None);
        assert_eq!(
            parse_iso_minute("2026-12-17T16:00:00.000Z").as_deref(),
            Some("2026-12-17T16:00")
        );
        assert_eq!(parse_iso_minute(""), None);
    }

    #[test]
    fn drops_offers_whose_deadline_has_passed() {
        let items = combine(
            parse_epic(&epic_fixture()),
            parse_gamerpower(&gamerpower_fixture()),
        );

        let kept = drop_expired(items.clone(), "2026-12-15");
        assert_eq!(
            kept.iter().map(|item| item.id.as_str()).collect::<Vec<_>>(),
            vec!["gp:1", "gp:4"]
        );

        let later = drop_expired(items, "2026-12-18");
        assert_eq!(
            later
                .iter()
                .map(|item| item.id.as_str())
                .collect::<Vec<_>>(),
            vec!["gp:4"]
        );
    }

    #[test]
    fn formats_the_current_date() {
        assert_eq!(days_to_date(0), (1970, 1, 1));
        assert_eq!(days_to_date(20_000), (2024, 10, 4));
        let today = current_utc_date();
        assert_eq!(today.len(), 10);
        assert_eq!(&today[4..5], "-");
        assert_eq!(&today[7..8], "-");
    }

    /// Teste manual contra as APIs reais:
    /// `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml live -- --ignored`
    #[test]
    #[ignore = "consulta as APIs reais"]
    fn fetches_live_sources() {
        let payload = tauri::async_runtime::block_on(fetch_payload()).expect("consulta");
        assert!(payload.sources.epic || payload.sources.gamerpower);
        for item in &payload.items {
            assert!(item.url.starts_with("https://"));
            assert!(!item.title.is_empty());
        }
        println!(
            "{} ofertas (epic={}, gamerpower={})",
            payload.items.len(),
            payload.sources.epic,
            payload.sources.gamerpower
        );
        for item in payload.items.iter().take(12) {
            println!(
                "- [{}] {} :: {} :: {}",
                item.store,
                item.title,
                item.ends_at.as_deref().unwrap_or("sem prazo"),
                item.url
            );
        }
    }
}
