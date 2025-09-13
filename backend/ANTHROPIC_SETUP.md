# 🤖 AI Integration Setup Guide

## 🔄 **UPDATED: Now Using Google Gemini!**

**PulseAI has been upgraded to use Google Gemini AI instead of Anthropic Claude.**

**👉 Please see `GOOGLE_GEMINI_SETUP.md` for the new setup instructions.**

---

## 📋 Previous Anthropic Setup (Legacy)

*This setup is no longer used but preserved for reference.*

## 🔑 Get Your Free Anthropic API Key

### Step 1: Create Anthropic Account
1. Go to **https://console.anthropic.com**
2. Sign up with your email
3. Verify your account
4. Get **$5 free credits** for new users!

### Step 2: Create API Key
1. Go to **https://console.anthropic.com/settings/keys**
2. Click **"Create Key"**  
3. Name it: `PulseAI-Hackathon`
4. **Copy the key** (starts with `sk-ant-api...`)

### Step 3: Add to Backend Environment
1. **Navigate to backend folder**:
   ```bash
   cd backend
   ```

2. **Create `.env` file** (if not exists):
   ```bash
   touch .env
   ```

3. **Add your Anthropic API key**:
   ```bash
   echo "ANTHROPIC_API_KEY=your_api_key_here" >> .env
   ```

   **Replace `your_api_key_here` with your actual key!**

### Step 4: Verify Setup
```bash
# Start backend
node src/server.js
```

**Look for**:
```
✅ Anthropic (Claude) service initialized
```

**Instead of**:
```
❌ Anthropic API key not found - using simulated responses
```

## 🎯 Why Anthropic Claude?

- **Better conversational AI** than GPT-3.5
- **More reliable** for medical contexts
- **Faster responses** in many cases
- **Better instruction following**
- **Free tier available**

## 💰 Usage & Costs

**Free Tier:**
- **$5 in free credits** for new accounts
- Claude 3 Sonnet: **~$0.003 per 1K tokens**
- **Perfect for hackathons!**

**Estimated Conversation Cost:**
- **Complete medical assessment**: ~$0.05-$0.15
- **Your $5 credit**: ~50-100 full conversations

## 🔧 Model Configuration

The system uses **Claude 3 Sonnet** which provides:
- ✅ **High quality responses**
- ✅ **Good speed/cost balance** 
- ✅ **Reliable medical conversation**
- ✅ **Strong instruction following**

## ⚠️ Important Notes

1. **Keep your API key secret**
2. **Don't commit `.env` to git**
3. **Claude respects medical constraints** better than GPT
4. **Fallback responses work** if API fails
5. **All medical logic stays database-driven**

## 🚀 Test Your Integration

**Start a conversation and look for**:
- Natural, empathetic responses
- Proper medical question flow  
- "Anthropic (Claude) response generated" in logs
- `"source": "anthropic"` in backend logs

## 🆘 Troubleshooting

### "API key not found"
```bash
# Check .env file exists and has correct key
cat .env
```

### "401 Unauthorized"  
- Check your API key is correct
- Ensure it starts with `sk-ant-api`
- Regenerate key if needed

### "429 Rate Limit"
- You've used your free credits
- Add billing info at https://console.anthropic.com/settings/billing

### "Fallback responses"
- Check backend logs for specific error
- Verify internet connection
- API key may be invalid

## 🎉 Success Indicators

✅ **Working Setup:**
```
✅ Anthropic (Claude) response generated
"source": "anthropic", 
"generated": true
```

❌ **Not Working:**
```
⚠️ Anthropic API key not found
"source": "fallback",
"generated": false  
```

---

**Ready to build amazing medical AI experiences with Claude! 🚀**
