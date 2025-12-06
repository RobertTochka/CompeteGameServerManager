import { promises as fs } from "fs";

/**
 * Прочитать окончание файла (последние bytesToRead байт) и вернуть как строку.
 * Если файл меньше, вернёт весь файл.
 */
async function readLastChunk(path, bytesToRead = 2 * 1024 * 1024) {
  console.log("11");
  const st = await fs.stat(path);
  const size = st.size;
  const start = Math.max(0, size - bytesToRead);
  console.log("22");
  const fh = await fs.open(path, "r");
  try {
    console.log("33");
    const buf = Buffer.alloc(size - start);
    await fh.read(buf, 0, buf.length, start);
    console.log("44");
    return buf.toString("utf8");
  } finally {
    await fh.close();
  }
}

/** Попытка безопасно превратить строку в число (int или float). */
function parseNumberLike(s) {
  if (s === null || s === undefined) return null;
  if (typeof s === "number") return s;
  const trimmed = String(s).trim();
  if (trimmed === "") return null;
  const normalized = trimmed.replace(",", ".");
  const n = Number(normalized);
  if (Number.isFinite(n)) {
    return Number.isInteger(n) ? Math.trunc(n) : n;
  }
  return null;
}

/** Преобразовать объект игрока, приводя числовые поля к числам */
function normalizePlayerObject(fields, valuesArr) {
  const player = {};
  for (let i = 0; i < fields.length; i++) {
    const key = fields[i];
    const raw = valuesArr[i] !== undefined ? String(valuesArr[i]).trim() : "";
    const num = parseNumberLike(raw);
    player[key] = num !== null ? num : raw === "" ? null : raw;
  }
  return player;
}

/** Попытаться распарсить JSON-блок (строку содержащую JSON) */
function tryParseJsonBlock(blockText) {
  const firstBrace = blockText.indexOf("{");
  const lastBrace = blockText.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace)
    return null;
  const jsonText = blockText.slice(firstBrace, lastBrace + 1);
  try {
    return JSON.parse(jsonText);
  } catch (e) {
    return null;
  }
}

/** Вспомогательный парсер (регекс) */
function extractValuesFromText(block) {
  const parsed = tryParseJsonBlock(block);
  if (parsed && parsed.fields && parsed.players) {
    const fieldsStr = parsed.fields;
    const fields = String(fieldsStr)
      .split(",")
      .map((f) => f.trim())
      .filter(Boolean);
    const players = [];
    const playersSrc = parsed.players;
    if (typeof playersSrc === "object" && !Array.isArray(playersSrc)) {
      const keys = Object.keys(playersSrc).sort();
      for (const k of keys) {
        const val = playersSrc[k];
        if (typeof val === "string") {
          const vals = val.split(",").map((v) => v.trim());
          players.push(normalizePlayerObject(fields, vals));
        }
      }
    } else if (Array.isArray(playersSrc)) {
      for (const val of playersSrc) {
        if (typeof val === "string") {
          const vals = val.split(",").map((v) => v.trim());
          players.push(normalizePlayerObject(fields, vals));
        } else if (typeof val === "object") {
          const vals = fields.map((f) =>
            val[f] !== undefined ? String(val[f]) : ""
          );
          players.push(normalizePlayerObject(fields, vals));
        }
      }
    }
    const score_t =
      parsed.score_t !== undefined ? parseNumberLike(parsed.score_t) : null;
    const score_ct =
      parsed.score_ct !== undefined ? parseNumberLike(parsed.score_ct) : null;
    const map = parsed.map === undefined ? null : parsed.map;
    return { map, score_t, score_ct, players };
  }

  // fallback — регекс-парсер
  const scoreTMatch = block.match(/"score_t"\s*:\s*"(\d+)"/);
  const scoreCTMatch = block.match(/"score_ct"\s*:\s*"(\d+)"/);
  const fieldsMatch = block.match(/"fields"\s*:\s*"([^"]+)"/);
  const mapMatch = block.match(/"map"\s*:\s*"([^"]+)"/);
  const playersMatches = [...block.matchAll(/"player_(\d+)"\s*:\s*"([^"]+)"/g)];

  const map = mapMatch ? mapMatch[1] : null;
  const scoreT = scoreTMatch ? parseNumberLike(scoreTMatch[1]) : null;
  const scoreCT = scoreCTMatch ? parseNumberLike(scoreCTMatch[1]) : null;
  const fields = fieldsMatch
    ? fieldsMatch[1].split(",").map((f) => f.trim())
    : [];

  const players = [];
  for (const m of playersMatches) {
    const playerCsv = m[2];
    const values = playerCsv.split(",").map((v) => v.trim());
    players.push(normalizePlayerObject(fields, values));
  }

  if (map || scoreT !== null || scoreCT !== null || players.length > 0) {
    return { map, score_t: scoreT, score_ct: scoreCT, players };
  }
  return null;
}

/**
 * Основная функция: возвращает объект:
 * {
 *   score_t: number|null,
 *   score_ct: number|null,
 *   map: string|null,
 *   players: Array<Object>,
 *   teamWinner: 2|3|null
 * }
 */
export async function getLogData(logFile, options = {}) {
  console.log("Попытка распарсить лог");
  const { chunkBytes = 2 * 1024 * 1024 } = options;
  const data = {
    score_t: null,
    score_ct: null,
    map: null,
    players: [],
    teamWinner: 2,
  };

  // читаем только хвост файла
  console.log("Попытка выделить хвост");
  let tail;
  try {
    tail = await readLastChunk(logFile, chunkBytes);
  } catch (e) {
    return data;
  }
  console.log("хвост выделен");

  // 1) Попробуем найти последний JSON_BEGIN ... JSON_END блок (регекс global, возьмём последний матч)
  const jsonBlockRegex = /JSON_BEGIN([\s\S]*?)JSON_END/g;
  let lastMatch = null;
  let match;
  console.log("1");
  while ((match = jsonBlockRegex.exec(tail)) !== null) {
    lastMatch = match[1];
  }

  if (lastMatch) {
    console.log("2");
    const parsed = extractValuesFromText(lastMatch);
    if (parsed) {
      data.map = parsed.map === undefined ? null : parsed.map;
      data.score_t = parsed.score_t !== undefined ? parsed.score_t : null;
      data.score_ct = parsed.score_ct !== undefined ? parsed.score_ct : null;
      data.players = parsed.players === undefined ? [] : parsed.players;
      if (data.score_ct == null || data.score_t == null) {
        data.teamWinner = 2;
      } else if (data.score_ct > data.score_t) {
        data.teamWinner = 3;
      } else if (data.score_t > data.score_ct) {
        data.teamWinner = 2;
      } else {
        data.teamWinner = 2;
      }
      return data;
    }
  }
  console.log("3");
  // 2) Если JSON не найден/невалиден — пробуем найти MatchStatus строки и/или player_* с регексом по всему tail
  let bestMatch = { score_ct: null, score_t: null, map: null };

  const matchStatusRegex =
    /MatchStatus: Score: (\d+):(\d+) on map "([^"]+)" RoundsPlayed: (\d+)/;
  const playerRegex = /"player_(\d+)"\s*:\s*"([^"]+)"/g;
  const playersFound = [];

  console.log("4");
  const lines = tail.split(/\r?\n/);
  for (const line of lines) {
    const ms = line.match(matchStatusRegex);
    if (ms) {
      console.log("5");
      const scoreCT = parseNumberLike(ms[1]);
      const scoreT = parseNumberLike(ms[2]);
      if (
        bestMatch.score_ct === null ||
        bestMatch.score_t === null ||
        scoreCT > bestMatch.score_ct ||
        scoreT > bestMatch.score_t
      ) {
        console.log("6");
        bestMatch = { score_ct: scoreCT, score_t: scoreT, map: ms[3] };
      }
    }

    let pr;
    while ((pr = playerRegex.exec(line)) !== null) {
      playersFound.push({ idx: Number(pr[1]), csv: pr[2] });
    }
  }

  console.log("7");
  if (bestMatch.score_ct !== null) {
    data.score_ct = bestMatch.score_ct;
    data.score_t = bestMatch.score_t;
    data.map = bestMatch.map;
  }

  // если нашли player_* — попробуем собрать игроков (предположим, fields в tail есть ранее)
  if (playersFound.length > 0) {
    console.log("8");
    const fieldsMatch = tail.match(/"fields"\s*:\s*"([^"]+)"/);
    const fields = fieldsMatch
      ? fieldsMatch[1].split(",").map((f) => f.trim())
      : [];
    playersFound.sort((a, b) => a.idx - b.idx);
    for (const p of playersFound) {
      const vals = p.csv.split(",").map((v) => v.trim());
      data.players.push(normalizePlayerObject(fields, vals));
    }
  }
  console.log("9");

  if (data.score_ct == null || data.score_t == null) {
    data.teamWinner = 2;
  } else if (data.score_ct > data.score_t) {
    data.teamWinner = 3;
  } else if (data.score_t > data.score_ct) {
    data.teamWinner = 2;
  } else {
    data.teamWinner = 2;
  }

  return data;
}
