import { exec } from "child_process";
import { promisify } from "util";

const execPromise = promisify(exec);

export async function getLastCs2Update(steamCmdPath, appId = 730) {
  const steamcmdPath = steamCmdPath;

  const command = `${steamcmdPath} +login anonymous +app_info_update ${appId} +app_info_print ${appId} +quit`;

  try {
    const { stdout, stderr } = await execPromise(command);

    const versionMatch = stdout.match(
      /"public"\s*\{\s*"buildid"\s*"(\d+)"\s*"timeupdated"\s*"(\d+)"/
    );
    if (versionMatch) {
      const version = versionMatch[1];
      console.log(`Последняя версия CS2: ${version}`);
      return version;
    } else {
      console.log("Не удалось получить информацию о версии.");
      return null;
    }
  } catch (error) {
    console.error(`Ошибка при выполнении команды: ${error.stderr}`);
    return null;
  }
  return null;
}
