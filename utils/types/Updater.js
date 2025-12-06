import { bashCommandExecuter } from "../functions/bashCommandExecutor.js";

export class Updater {
  constructor() {
    this.lastUpdateTime = "";
    this.isServerEmpty = true;
    this.isUpdateAvailable = false;
  }
  setUpdateTime(value) {
    if (value == this.lastUpdateTime || value === null || value === "") return;
    this.lastUpdateTime = value;
    this.isUpdateAvailable = true;
  }
  isUpdateAvailable() {
    return this.isUpdateAvailable;
  }
  setIsServerEmpty(value) {
    this.isServerEmpty = !!value;
    if (value && this.isUpdateAvailable) this.updateServer();
  }
  async updateServer() {
    console.log("Start procedure of updating cs2 game server...");
    try {
      //await bashCommandExecuter(process.env.CS2_UPDATE_SCRIPT)();
      this.isUpdateAvailable = false;
      console.log("End procedure of updating...");
    } catch (e) {
      console.log("Failed to update due ", e.message);
    }
  }
}
