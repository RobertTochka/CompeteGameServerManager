import axios from "axios";
import "dotenv";

async function sendGameState(lobbyId, data) {
  const numericLobbyId = Number(lobbyId);
  if (isNaN(numericLobbyId)) {
    throw new Error("lobbyId должен быть числом");
  }
  const url = `${process.env.REMOTE_HOST}/api/gameserver/logs/${numericLobbyId}`;

  const headers = {
    Authorization: `Bearer ${process.env.ServiceKey}`,
    "Content-Type": "application/json",
  };

  try {
    console.log(`Отправка информации для лобби ${lobbyId}: `);
    console.log(data);
    const response = await axios.post(url, data, { headers });
    console.log(response.data);
  } catch (error) {
    handleAxiosError(error, data);
  }
}
const handleAxiosError = (error, requestData) => {
  if (error.response) {
    // Сервер ответил с кодом состояния, который не попадает в диапазон 2xx
    console.error(
      `Error making POST request: ${error.response.status} - ${
        error.response.data.message || error.response.statusText
      }`
    );
  } else if (error.request) {
    // Запрос был сделан, но ответа не было получено
    console.error(`Error making POST request: No response received`);
  } else {
    // Что-то произошло при настройке запроса, вызвав ошибку
    console.error(`Error making POST request: ${error.message}`);
  }

  console.error("Request data:", requestData);
};
export default sendGameState;
