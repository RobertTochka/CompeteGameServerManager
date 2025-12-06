const disposeProcesses = (cleanUpProcesses) => {
  process.on("exit", cleanUpProcesses);
  process.on("SIGINT", async () => {
    await cleanUpProcesses();
    process.exit();
  });
  process.on("SIGTERM", async () => {
    await cleanUpProcesses();
    process.exit();
  });
  process.on("uncaughtException", async (err) => {
    console.error("Uncaught exception:", err);
    await cleanUpProcesses();
    process.exit(1);
  });
};
export default disposeProcesses;
