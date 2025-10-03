const TelegramBot = require('node-telegram-bot-api');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const winston = require('winston');

// Logger setup
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});

// Initialize bot
const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN, { polling: true });
const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);

// Memory storage (in production, use a database)
const chatMemory = new Map();

// Error handler
function handleError(error, chatId) {
  logger.error('Error occurred:', error);
  bot.sendMessage(chatId, '❌ حدث خطأ. يرجى المحاولة مرة أخرى.');
}

// Start command
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  logger.info(`User ${chatId} started the bot`);
  
  const welcomeMessage = `
🤖 مرحباً بك في بوت الذكاء الاصطناعي!\n\nالأوامر المتاحة:\n/start - بدء المحادثة\n/help - عرض المساعدة\n/clear - مسح ذاكرة المحادثة\n/info - معلومات عن البوت\n\nأرسل أي رسالة وسأجيبك! 💬\n  `;
  
  bot.sendMessage(chatId, welcomeMessage);
});

// Help command
bot.onText(/\/help/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, `
📚 المساعدة:\n\n- أرسل أي سؤال وسأجيبك\n- يمكنني تذكر المحادثات السابقة\n- استخدم /clear لمسح الذاكرة\n- استخدم /info لمعرفة المزيد\n  `);
});

// Info command
bot.onText(/\/info/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, `
ℹ️ معلومات البوت:\n\n📊 الإحصائيات:\n- المستخدمين النشطين: ${chatMemory.size}\n- النموذج: Google Gemini AI\n- الإصدار: 1.0.0\n\n🔧 المميزات:\n✅ ذاكرة محادثة ذكية\n✅ معالجة أخطاء متقدمة\n✅ دعم الأوامر التفاعلية\n✅ نظام تسجيل شامل\n  `);
});

// Clear memory command
bot.onText(/\/clear/, (msg) => {
  const chatId = msg.chat.id;
  chatMemory.delete(chatId);
  logger.info(`Memory cleared for user ${chatId}`);
  bot.sendMessage(chatId, '🗑️ تم مسح ذاكرة المحادثة بنجاح!');
});

// Handle text messages
bot.on('message', async (msg) => {
  if (msg.text && !msg.text.startsWith('/')) {
    const chatId = msg.chat.id;
    const userMessage = msg.text;
    
    try {
      logger.info(`Message from ${chatId}: ${userMessage}`);
      
      // Get or create chat history
      if (!chatMemory.has(chatId)) {
        chatMemory.set(chatId, []);
      }
      const history = chatMemory.get(chatId);
      
      // Add user message to history
      history.push({ role: 'user', content: userMessage });
      
      // Generate AI response
      const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
      const chat = model.startChat({
        history: history.slice(0, -1).map(msg => ({
          role: msg.role === 'user' ? 'user' : 'model',
          parts: [{ text: msg.content }]
        }))
      });
      
      const result = await chat.sendMessage(userMessage);
      const response = result.response.text();
      
      // Add AI response to history
      history.push({ role: 'assistant', content: response });
      
      // Keep only last 10 messages
      if (history.length > 10) {
        history.splice(0, history.length - 10);
      }
      
      chatMemory.set(chatId, history);
      
      // Send response
      await bot.sendMessage(chatId, response);
      logger.info(`Response sent to ${chatId}`);
      
    } catch (error) {
      handleError(error, chatId);
    }
  }
});

// Handle photos
bot.on('photo', async (msg) => {
  const chatId = msg.chat.id;
  try {
    await bot.sendMessage(chatId, '📷 تم استقبال الصورة! سيتم إضافة معالجة الصور قريباً.');
    logger.info(`Photo received from ${chatId}`);
  } catch (error) {
    handleError(error, chatId);
  }
});

// Handle documents
bot.on('document', async (msg) => {
  const chatId = msg.chat.id;
  try {
    await bot.sendMessage(chatId, '📄 تم استقبال الملف! سيتم إضافة معالجة الملفات قريباً.');
    logger.info(`Document received from ${chatId}`);
  } catch (error) {
    handleError(error, chatId);
  }
});

// Global error handler
process.on('unhandledRejection', (error) => {
  logger.error('Unhandled rejection:', error);
});

logger.info('Telegram bot started successfully');
console.log('🤖 Telegram Bot is running...');
