#!/bin/bash
cd /Users/vrsingla/Documents/Hackathon/doctors-ai-assistant/backend

# Backup original .env
cp .env .env.backup

# Replace the telegram lines
sed -i '' 's|# TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here|TELEGRAM_BOT_TOKEN=7074583441:AAHsGx_KHG3z2IggyyDit6zm8uIjFgwvwBY|' .env
sed -i '' 's|# TELEGRAM_CHAT_ID=your_chat_id_here|TELEGRAM_CHAT_ID=8205092099|' .env
sed -i '' 's|# TELEGRAM_URGENT_CHAT_ID=your_urgent_chat_id_here|TELEGRAM_URGENT_CHAT_ID=8205092099|' .env

echo "✅ Telegram credentials updated in .env!"
