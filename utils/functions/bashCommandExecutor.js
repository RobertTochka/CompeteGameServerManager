import { spawn } from "child_process";

export const bashCommandExecuter = (pathToAnotherFile) => async () => {
  return new Promise((resolve, reject) => {
    const proc = spawn("bash", [pathToAnotherFile], {
      cwd: "/home/steam",
      env: {
        ...process.env,
        DOTNET_CLI_HOME: "/root",
        NUGET_PACKAGES: "/root/.nuget/packages",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    proc.stdout.on("data", (data) => {
      process.stdout.write(data);
    });

    proc.stderr.on("data", (data) => {
      process.stderr.write(data);
    });

    proc.on("error", (err) => {
      reject(err);
    });

    proc.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Script exited with code ${code}`));
    });
  });
};
