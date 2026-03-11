const express = require("express");
const app = express();

app.get("/", (req, res) => {
  res.send("Bot is running");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Server running");
});

const TelegramBot = require("node-telegram-bot-api");
const axios = require("axios");

const TOKEN = process.env.BOT_TOKEN;
const GOOGLE_WEBHOOK = process.env.GOOGLE_WEBHOOK;

/* ===============================
   Telegram Bot Polling Stable
================================ */

const bot = new TelegramBot(TOKEN, {
  polling: {
    interval: 300,
    autoStart: true,
    params: {
      timeout: 10
    }
  }
});

/* reconnect handler */
bot.on("polling_error", (error) => {
  console.log("Polling error:", error.code);
});

/* network error handler */
bot.on("error", (error) => {
  console.log("Telegram error:", error);
});

console.log("Bot is running...");

let userCardData = {};

const mainMenu = {
  reply_markup: {
    keyboard: [
      [{ text: '📝 Add Card ID' }, { text: '🔄 Change Card ID' }],
      [{ text: '/Change_shift' }]
    ],
    resize_keyboard: true
  }
};

bot.onText(/\/start/, (msg) => {
  bot.sendMessage(msg.chat.id, "សួស្តី! សូមជ្រើសរើសមុខងារខាងក្រោម៖", mainMenu);
});

bot.on("message", async (msg) => {
  if (msg.photo || !msg.text) return;

  const chatId = msg.from.id;
  const text = msg.text;

  if (text === '📝 Add Card ID' || text === '🔄 Change Card ID') {
    userCardData[chatId] = { step: 'waiting' };
    return bot.sendMessage(chatId, "សូមវាយបញ្ចូលលេខ ID Card ថ្មីរបស់អ្នក៖");
  }

  if (userCardData[chatId] && userCardData[chatId].step === 'waiting' && !text.startsWith('/')) {
    userCardData[chatId].temp = text;
    userCardData[chatId].step = 'confirm';

    return bot.sendMessage(chatId, `តើអ្នកចង់ប្រើ ID Card: ${text} នេះមែនទេ?`, {
      reply_markup: {
        inline_keyboard: [[
          { text: "✅ បញ្ជាក់ (Confirm)", callback_data: `save_${chatId}` },
          { text: "❌ បោះបង់", callback_data: "cancel" }
        ]]
      }
    });
  }
});

bot.on("callback_query", async (query) => {
  const fromId = query.from.id;

  if (query.data.startsWith("save_")) {
    if (userCardData[fromId]) {
      userCardData[fromId].finalId = userCardData[fromId].temp;
      delete userCardData[fromId].step;

      await bot.answerCallbackQuery(query.id, { text: "រក្សាទុកបានជោគជ័យ!" });

      await bot.sendMessage(
        query.message.chat.id,
        `✅ ID Card: ${userCardData[fromId].finalId} រួចរាល់!`,
        mainMenu
      );
    }
  } else if (query.data === "cancel") {
    delete userCardData[fromId];

    await bot.sendMessage(
      query.message.chat.id,
      "បានបោះបង់ការកំណត់។",
      mainMenu
    );
  }
});

/* Change shift */

bot.onText(/\/Change_shift/, async (msg) => {
  const fromId = msg.from.id;

  const now = new Date();
  const date = now.toLocaleDateString("en-GB");
  const time = now.toLocaleTimeString("en-GB", { hour12: false });

  const web = msg.from.first_name
    ? msg.from.first_name.toUpperCase()
    : "UNKNOWN";

  const myCardId =
    (userCardData[fromId] && userCardData[fromId].finalId)
      ? userCardData[fromId].finalId
      : "Not Set";

  const reportText =
    `🌐 Web: ${web}\n` +
    `🆔 ID: /Change_shift\n` +
    `🪪 ID Card: ${myCardId}\n` +
    `📅 Date: ${date}\n` +
    `⏰ Time: ${time}`;

  await bot.sendMessage(msg.chat.id, reportText);

  if (myCardId !== "Not Set") {
    axios.post(GOOGLE_WEBHOOK, {
      web,
      id: "/Change_shift",
      cardId: myCardId,
      date,
      time
    }).catch(() => console.log("Sheet Error"));
  }
});

/* Photo */

bot.on("photo", async (msg) => {

  const fromId = msg.from.id;

  const now = new Date();
  const date = now.toLocaleDateString("en-GB");
  const time = now.toLocaleTimeString("en-GB", { hour12: false });

  const id = msg.caption ? msg.caption.trim() : "NoID";

  const web = msg.from.first_name
    ? msg.from.first_name.toUpperCase()
    : "UNKNOWN";

  const myCardId =
    (userCardData[fromId] && userCardData[fromId].finalId)
      ? userCardData[fromId].finalId
      : "Not Set";

  const reportText =
    `🌐 Web: ${web}\n` +
    `🆔 ID: ${id}\n` +
    `🪪 ID Card: ${myCardId}\n` +
    `📅 Date: ${date}\n` +
    `⏰ Time: ${time}`;

  await bot.sendMessage(msg.chat.id, reportText, {
    reply_to_message_id: msg.message_id
  });

  if (myCardId !== "Not Set") {
    axios.post(GOOGLE_WEBHOOK, {
      web,
      id,
      cardId: myCardId,
      date,
      time
    }).catch(() => console.log("Sheet Error"));
  }
});