# 🤖 AI Integration Setup Guide

## 🔄 **UPDATED: Now Using Google Gemini!**

**PulseAI has been upgraded to use Google Gemini AI instead of OpenAI.**

**👉 Please see `GOOGLE_GEMINI_SETUP.md` for the new setup instructions.**

---

## 📋 Previous OpenAI Setup (Legacy)

*This setup is no longer used but preserved for reference.*

## 🔑 Get Your Free OpenAI API Key

### Step 1: Create OpenAI Account
1. Go to **https://platform.openai.com**
2. Sign up with your email
3. **Verify phone number** (required for free credits)
4. Get **$5 free credits** (plenty for hackathon!)

### Step 2: Create API Key
1. Go to **https://platform.openai.com/api-keys**
2. Click **"Create new secret key"**  
3. Name it: `PulseAI-Hackathon`
4. **Copy the key** (starts with `sk-proj-...`)

### Step 3: Add to Your Project
1. Open `backend/.env` file
2. Replace: `OPENAI_API_KEY=your_openai_api_key_here`
3. With: `OPENAI_API_KEY=sk-proj-your-actual-key-here`
4. Save the file

## 🚀 How AI Works in PulseAI

### ✅ What AI Does:
- **Natural conversation** - Makes interactions human-like
- **Empathetic responses** - Professional, caring tone  
- **Question presentation** - Shows database questions naturally
- **Language translation** - "crushing pain" → "chest pain"

### ❌ What AI Does NOT Do:
- **Medical diagnosis** - No medical knowledge used
- **Symptom inference** - Only database symptoms allowed
- **Treatment suggestions** - Redirects to doctor
- **Add new questions** - Only uses database questions

### 🔒 Database Rules Stay in Control:
- All questions come from `Datasetab94db.json`
- All scoring uses database rules  
- All medical logic stays rule-based
- AI just makes it conversational

## 🧪 Testing AI Integration

### Without API Key (Fallback Mode):
```
✅ System works normally
✅ Uses hardcoded professional responses  
✅ All medical logic intact
❌ Less natural conversation
```

### With API Key (AI-Powered):
```  
✅ Natural, empathetic responses
✅ Understands complex descriptions
✅ Same medical accuracy
✅ Better patient experience
```

## 💡 Cost Information

### Free Tier ($5 Credits):
- **~500-1000 conversations** for hackathon
- **Perfect for demos and testing**
- **No upfront cost**

### After Free Credits:
- **GPT-3.5-turbo**: ~$0.001-0.01 per conversation
- **Very affordable** for production use

## 🔧 Troubleshooting

### "Invalid API key"
- Make sure you copied the complete key
- Key should start with `sk-proj-`
- No extra spaces in `.env` file

### "Rate limit exceeded"  
- Free tier: 3 requests/minute, 200/day
- Add small delays between rapid requests

### "No free credits"
- Verify phone number on OpenAI platform
- Check Billing → Usage page
- Credits may take a few minutes to appear

## 📊 Monitor Usage
- Check usage: **https://platform.openai.com/usage**
- Track remaining credits
- Set up billing alerts if needed

---

## 🎯 Ready to Test!

1. **Add your OpenAI key** to `.env`
2. **Restart PulseAI server**
3. **Test natural conversations!**

Your AI assistant will now:
- Understand complex symptom descriptions
- Respond naturally and empathetically  
- Follow database rules exactly
- Provide better patient experience

**Perfect for hackathon demonstrations! 🚀**
