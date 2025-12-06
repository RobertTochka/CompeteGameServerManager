import { promises as fs } from "fs";
import sendGameState from "./semdGameStateToServer.js";
import { getLogData } from "./getGameStateFromLogs.js";
const configureProcessLogging = (proc, logFile, lobbyId, processes) => {
  let sendGameLogsTask = async () => {
    try {
      if (!processes[lobbyId]) {
        clearInterval(sendGameLogsTask);
        return;
      }
      let data = await getLogData(logFile);
      sendGameState(lobbyId, data);
    } catch {
      console.log("failed to extract data");
    }
  };
  setInterval(sendGameLogsTask, 30_000);
  proc.stdout.on("data", async (data) => {
    const dataString = data.toString("utf-8");
    if (
      dataString.includes(
        "CTextConsoleWin::GetLine: !GetNumberOfConsoleInputEvents"
      )
    )
      return;
    await fs.appendFile(logFile, data);
  });

  proc.stderr.on("data", async (data) => {
    await fs.appendFile(logFile, data);
  });

  proc.on("exit", (code, signal) => {
    console.error(`Process exited: code=${code} signal=${signal}`);
  });
  proc.on("close", async (code) => {
    clearInterval(sendGameLogsTask);
    await fs.appendFile(logFile, `\nProcess exited with code ${code}`);
  });
  proc.on("error", async (err) => {
    clearInterval(sendGameLogsTask);
    await fs.appendFile(logFile, `\nProcess exited with error ${err}`);
    throw err;
  });
};
export default configureProcessLogging;
