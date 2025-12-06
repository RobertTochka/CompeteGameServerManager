import dotenv from "dotenv";
import express from "express";
import { spawn } from "child_process";
import os from "os";
import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import authMiddleware from "./utils/middlewares/authMiddleware.js";
import configureProcessLogging from "./utils/functions/configureProcessLogging.js";
import disposeProcesses from "./utils/functions/disposeProcesses.js";
import { getLastCs2Update } from "./utils/functions/getLastCs2Update.js";
import { Updater } from "./utils/types/Updater.js";
import { deleteOldDemFiles } from "./utils/functions/deleteOldDemoFiles.js";
import { checkServerStatus } from "./utils/middlewares/availabilityChecker.js";
import { getLogData } from "./utils/functions/getGameStateFromLogs.js";
import sendGameState from "./utils/functions/semdGameStateToServer.js";

dotenv.config();
const app = express();
const port = process.env.PORT;

export let updater = new Updater();
let processes = {};

app.use(express.json());

app.use(authMiddleware);
app.use(checkServerStatus);

app.post("/start", async (req, res) => {
  try {
    if (updater.isUpdateAvailable) {
      res.status(503).json({ error: "Сервер временно недоступен" });
      return;
    }
    const { port, lobbyId, startMap } = req.body;
    const workshopMap = startMap ? ["+host_workshop_map", `${startMap}`] : [""];
    const args = [
      "-dedicated",
      "+hostport",
      port,
      "+map",
      "de_nuke",
      ...workshopMap,
      "+sv_setsteamaccount",
      process.env.GAME_SERVER_LOGIN_TOKEN,
      "-authkey",
      process.env.STEAM_API_KEY,
    ];
    let command;
    if (os.platform() === "win32") {
      command = process.env.CS2_PATH_WIN;
    } else {
      command = process.env.CS2_PATH_UNIX;
    }
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const proc = spawn(command, args, {
      stdio: ["pipe", "pipe", "pipe"],
    });
    const logFile = path.join(__dirname, `logs/${lobbyId}.log`);
    configureProcessLogging(proc, logFile, lobbyId, processes);
    processes[lobbyId] = { proc, logFile };
    res.json({ id: lobbyId, message: "Process started" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error starting process", error });
  }
});
app.get("/output", async (req, res) => {
  try {
    const { lobbyId } = req.body;
    const processInfo = processes[lobbyId];
    if (!processInfo) {
      return res.status(404).json({ message: "Process not found" });
    }
    const data = await fs.readFile(processInfo.logFile, "utf8");
    res.json({ id: lobbyId, output: data });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error reading log file", error: err });
  }
});
app.get("/healthcheck", (req, res) => {
  try {
    res.status(200).json({ message: "Server is healthy" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server is not healthy", error: err });
  }
});
app.get("/demo", async (req, res) => {
  try {
    const id = req.query.id;
    const mapname = req.query.mapname;
    if (!id || !mapname) {
      return res.status(400).send("ID and mapname is required");
    }
    const filePath = path.join(process.env.DEMO_FOLDER, `${id}_${mapname}.dem`);
    await fs.access(filePath);
    res.sendFile(filePath);
  } catch (error) {
    console.log(error);
    res.status(404).send("File not found");
  }
});
app.post("/kill", async (req, res) => {
  try {
    const { lobbyId } = req.body;
    const processInfo = processes[lobbyId];
    if (!processInfo) {
      return res.status(404).json({ message: "Process not found" });
    }

    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const logFile = path.join(__dirname, `logs/${lobbyId}.log`);
    const data = await getLogData(logFile);
    sendGameState(lobbyId, data);

    processInfo.proc.kill();
    delete processes[lobbyId];
    await fs.unlink(processInfo.logFile);
    res.json({ id: lobbyId, message: "Process killed and log file deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error deleting log file", error: err });
  }
});
const cleanUpProcesses = async () => {
  for (const id in processes) {
    const processInfo = processes[id];
    processInfo.proc.kill();
    await fs.unlink(processInfo.logFile);
  }
  processes = {};
};
disposeProcesses(cleanUpProcesses);
setInterval(() => {
  const processArray = Object.values(processes).map((proc) => ({
    logFile: proc.logFile,
  }));
  console.log("--->ACTIVE SESSIONS<-----");
  console.log(processArray);
  updater.setIsServerEmpty(processArray.length === 0);
  console.log("=========================");
}, 60000);
setInterval(async () => {
  console.log("Start procedure of checking last update time..");
  const dateOfCurrentUpdate = await getLastCs2Update(process.env.STEAMCMD_PATH);
  console.log(`Last update time is ${dateOfCurrentUpdate}`);
  updater.setUpdateTime(dateOfCurrentUpdate || "");
}, 1000 * 60);
setInterval(async () => {
  console.log("Start procedure of deleting old .dem files...");
  await deleteOldDemFiles(process.env.DEMO_FOLDER);
}, 604800000);
app.listen(port, () => {
  console.log(`Server is running on http://${process.env.IP}:${port}`);
});
