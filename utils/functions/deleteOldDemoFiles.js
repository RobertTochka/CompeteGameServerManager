import * as fs from "fs";
import * as path from "path";
export async function deleteOldDemFiles(directory) {
  try {
    const files = await fs.promises.readdir(directory); // Читаем все файлы в каталоге
    const currentDate = new Date();

    for (const file of files) {
      const filePath = path.join(directory, file);
      const fileStats = await fs.promises.stat(filePath); // Получаем информацию о файле

      // Проверяем, является ли это файл и имеет ли он расширение .dem
      if (fileStats.isFile() && path.extname(file) === ".dem") {
        const fileModifiedDate = new Date(fileStats.mtime); // Дата последнего изменения файла
        const diffTime = Math.abs(currentDate - fileModifiedDate); // Разница во времени (в миллисекундах)
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); // Разница в днях

        // Если файл старше 14 дней, удаляем его
        if (diffDays > 14) {
          await fs.promises.unlink(filePath);
          console.log(`Файл ${file} был удален, так как он старше 2 недель.`);
        }
      }
    }
  } catch (error) {
    console.error("Ошибка:", error);
  }
}
