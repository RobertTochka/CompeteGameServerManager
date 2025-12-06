function extractValues(logData) {
  const scoreTMatch = logData.match(/"score_t"\s*:\s*"(\d+)"/);
  const scoreCTMatch = logData.match(/"score_ct"\s*:\s*"(\d+)"/);
  const fieldsMatch = logData.match(/"fields"\s*:\s*"([^"]+)"/);
  const mapMatch = logData.match(/"map"\s*:\s*"([^"]+)"/);

  const playersMatches = [
    ...logData.matchAll(/"player_(\d+)"\s*:\s*"([^"]+)"/g),
  ];

  const map = mapMatch ? mapMatch[1] : null;
  const scoreT = scoreTMatch ? scoreTMatch[1] : null;
  const scoreCT = scoreCTMatch ? scoreCTMatch[1] : null;
  const fields = fieldsMatch
    ? fieldsMatch[1].split(",").map((field) => field.trim())
    : null;

  const players = [];
  playersMatches.forEach((match) => {
    const playerData = match[2].split(",").map((value) => value.trim());
    const playerObject = {};
    fields.forEach((field, index) => {
      playerObject[field] = playerData[index];
    });
    players.push(playerObject);
  });

  if (map && scoreT && scoreCT && players.length > 0) {
    return {
      map,
      score_t: scoreT,
      score_ct: scoreCT,
      players: players,
    };
  }

  return null;
}
export async function getLogData(logFile) {
  const data = {
    score_t: null,
    score_ct: null,
    map: null,
    players: {},
    teamWinner: null,
  };

  const fileStream = fs.createReadStream(logFile, { encoding: "utf-8" });
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  let logEntries = [];
  for await (const line of rl) {
    logEntries.push(line);
  }

  logEntries.reverse(); // Инвертируем порядок строк для чтения с конца

  let jsonData = "";
  for (const line of logEntries) {
    if (line.includes("JSON_END")) {
      jsonData = line + "\n" + jsonData;
    } else if (line.includes("JSON_BEGIN")) {
      jsonData = line + "\n" + jsonData;
      const parsedData = extractValues(jsonData);
      if (parsedData) {
        Object.assign(data, parsedData);
        break;
      }
      jsonData = ""; // Очистка для следующего блока JSON
    } else if (jsonData) {
      jsonData = line + "\n" + jsonData;
    }

    const matchStatusMatch = line.match(
      /MatchStatus: Score: (\d+):(\d+) on map "([^"]+)" RoundsPlayed: (\d+)/
    );
    if (matchStatusMatch) {
      const scoreCT = parseInt(matchStatusMatch[1]);
      const scoreT = parseInt(matchStatusMatch[2]);
      const map = matchStatusMatch[3];
      data.map = map;
      data.score_ct = scoreCT;
      data.score_t = scoreT;
      data.teamWinner = scoreCT > scoreT ? "3" : "2";
    }
  }

  return data;
}

export function extractIp(ip) {
  if (ip.startsWith("::ffff:")) {
    return ip.split(":").pop();
  }
  return ip;
}
