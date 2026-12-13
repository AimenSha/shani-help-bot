import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;

const DEFAULT_GREETING_EN =
  `🚗 *Welcome to Shani Motor Driving School!*\n` +
  `_26+ Years of Trusted Driving Training in Punnapra, Alappuzha (4.8★ Rated)_\n\n` +
  `Learn safely with One-to-One road training, our own H & 8 practice ground, and complete MVD license support.\n\n` +
  `⚠️ *Please note:* Do *not* call this bot number. For direct phone calls, please contact our office at *+91 99950 20650*.`;

const DEFAULT_GREETING_ML =
  `🚗 *ഷാനി മോട്ടോർ ഡ്രൈവിംഗ് സ്കൂളിലേക്ക് സ്വാഗതം!*\n` +
  `_പുന്നപ്ര, ആലപ്പുഴയിൽ 26 വർഷത്തിലധികം പ്രവൃത്തിപരിചയമുള്ള വിശ്വസ്ത സ്ഥാപനം (4.8★)_\n\n` +
  `⚠️ *ശ്രദ്ധിക്കുക:* ഈ ബോട്ട് നമ്പറിലേക്ക് ദയവായി വിളിക്കരുത്. നേരിട്ട് വിളിക്കുന്നതിനായി ഞങ്ങളുടെ ഓഫീസ് നമ്പറായ *+91 99950 20650*-ൽ ബന്ധപ്പെടുക.`;

async function sendWhatsApp(payload) {
  const res = await fetch(`https://graph.facebook.com/v26.0/${PHONE_NUMBER_ID}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ messaging_product: 'whatsapp', ...payload }),
  });
  if (!res.ok) {
    console.error('WhatsApp API error:', await res.text());
  }
}

async function logContact(phone, contactName, queryText) {
  try {
    const { error } = await supabase.from('shani_logs').insert([
      {
        phone: String(phone || ''),
        contact_name: contactName || 'Student',
        query_text: String(queryText || '').slice(0, 500),
      },
    ]);
    if (error) console.error('Supabase shani_logs insert error:', error);
  } catch (err) {
    console.error('Log contact exception:', err);
  }
}

async function sendWelcomeWithLanguageButtons(to) {
  const { data: settingsRows } = await supabase
    .from('shani_settings')
    .select('key, value')
    .in('key', ['greeting_en', 'greeting_ml']);

  const settings = {};
  (settingsRows || []).forEach((r) => {
    settings[r.key] = r.value;
  });

  const greetEn = (settings.greeting_en || DEFAULT_GREETING_EN).trim();
  const greetMl = (settings.greeting_ml || DEFAULT_GREETING_ML).trim();

  const bodyText = (
    `${greetEn}\n\n` +
    `${greetMl}\n\n` +
    `👇 *Choose your preferred language / ഭാഷ തിരഞ്ഞെടുക്കുക:*`
  ).slice(0, 1024);

  await sendWhatsApp({
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: bodyText },
      action: {
        buttons: [
          { type: 'reply', reply: { id: 'LANG_EN', title: '🇬🇧 English' } },
          { type: 'reply', reply: { id: 'LANG_ML', title: '🇮🇳 മലയാളം' } },
        ],
      },
    },
  });
}

async function sendCategoryMainMenu(to, lang) {
  const { data: categories, error } = await supabase
    .from('shani_categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .limit(10);

  if (error) {
    console.error('Supabase shani_categories error:', error);
  }

  const activeCategories = (categories || []).filter((c) => c.is_active !== false);
  const isMl = lang === 'ml';

  if (!activeCategories.length) {
    await sendWhatsApp({
      to,
      type: 'text',
      text: {
        body: isMl
          ? '⚠️ നിലവിൽ വിഭാഗങ്ങൾ ലഭ്യമല്ല. ദയവായി അഡ്മിൻ പാനലിൽ വിഭാഗങ്ങൾ ചേർക്കുക അല്ലെങ്കിൽ +91 99950 20650 എന്ന നമ്പറിൽ ബന്ധപ്പെടുക.'
          : '⚠️ No active FAQ categories found yet. Please add categories in the admin panel or contact +91 99950 20650.',
      },
    });
    return;
  }

  const rows = activeCategories.map((cat) => ({
    id: `CAT_${cat.id}`,
    title: ((isMl ? cat.title_ml : cat.title_en) || cat.title_en || 'Category').slice(0, 24),
    description: ((isMl ? cat.desc_ml : cat.desc_en) || '').slice(0, 72),
  }));

  await sendWhatsApp({
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      header: {
        type: 'text',
        text: (isMl ? 'മെയിൻ മെനു — വിഭാഗം തിരഞ്ഞെടുക്കുക' : 'Main Menu — Choose a Category').slice(0, 60),
      },
      body: {
        text: isMl
          ? 'താഴെ നൽകിയിരിക്കുന്ന വിഭാഗങ്ങളിൽ ഒന്ന് തിരഞ്ഞെടുക്കുക 👇'
          : 'Please select a topic category below 👇',
      },
      footer: { text: 'shanimds.com | +91 99950 20650' },
      action: {
        button: (isMl ? 'വിഭാഗങ്ങൾ കാണുക' : 'Choose Category').slice(0, 20),
        sections: [{ title: isMl ? 'വിഭാഗങ്ങൾ' : 'Categories', rows }],
      },
    },
  });
}

async function sendCategoryQuestions(to, categoryId, lang) {
  const { data: cat, error: catError } = await supabase
    .from('shani_categories')
    .select('title_en, title_ml')
    .eq('id', categoryId)
    .single();

  if (catError) {
    console.error('Supabase category fetch error:', catError);
  }

  const { data: faqs, error: faqError } = await supabase
    .from('shani_faqs')
    .select('*')
    .eq('category_id', categoryId)
    .order('sort_order', { ascending: true })
    .limit(10);

  if (faqError) {
    console.error('Supabase shani_faqs error:', faqError);
  }

  const activeFaqs = (faqs || []).filter((f) => f.is_active !== false);
  if (!activeFaqs.length) return sendCategoryMainMenu(to, lang);
  const isMl = lang === 'ml';

  const rows = activeFaqs.map((faq, idx) => {
    const fullQuestion = (
      isMl
        ? faq.menu_title_ml || faq.question_ml || faq.menu_title_en || faq.question_en
        : faq.menu_title_en || faq.question_en
    ) || 'Question';

    const customShort = isMl ? faq.menu_desc_ml : faq.menu_desc_en;

    const rowTitle = customShort
      ? customShort.slice(0, 24)
      : fullQuestion.length <= 24
        ? fullQuestion
        : `${isMl ? 'ചോദ്യം' : 'Question'} ${idx + 1}`;

    const rowDesc = customShort
      ? fullQuestion.slice(0, 72)
      : fullQuestion.length <= 24
        ? ''
        : fullQuestion.slice(0, 72);

    return {
      id: `FAQ_${faq.id}`,
      title: rowTitle,
      description: rowDesc,
    };
  });

  await sendWhatsApp({
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      header: {
        type: 'text',
        text: ((isMl ? cat?.title_ml : cat?.title_en) || 'Questions').slice(0, 60),
      },
      body: {
        text: isMl
          ? 'നിങ്ങളുടെ ചോദ്യം തിരഞ്ഞെടുക്കുക 👇'
          : 'Select your question from the list below 👇',
      },
      footer: { text: 'shanimds.com | +91 99950 20650' },
      action: {
        button: (isMl ? 'ചോദ്യങ്ങൾ കാണുക' : 'Select Question').slice(0, 20),
        sections: [{ title: isMl ? 'ചോദ്യങ്ങൾ' : 'Questions', rows }],
      },
    },
  });
}

async function sendFaqAnswer(to, faqId, lang) {
  const { data: faq, error } = await supabase
    .from('shani_faqs')
    .select('category_id, answer_en, answer_ml, image_url')
    .eq('id', faqId)
    .single();

  if (error) {
    console.error('Supabase FAQ answer error:', error);
  }

  if (!faq) return sendCategoryMainMenu(to, lang);

  const isMl = lang === 'ml';
  const baseAnswer = (isMl ? faq.answer_ml : faq.answer_en) || faq.answer_en || '';
  const contactFooter = isMl
    ? `\n\n📞 *കൂടുതൽ ചോദ്യങ്ങൾക്ക് ബന്ധപ്പെടുക:* +91 99950 20650`
    : `\n\n📞 *For further questions, contact:* +91 99950 20650`;
  const fullText = (baseAnswer + contactFooter).slice(0, 1024);

  const navButtons = [
    {
      type: 'reply',
      reply: {
        id: `CAT_${faq.category_id}`,
        title: (isMl ? '📋 മറ്റു ചോദ്യങ്ങൾ' : '📋 More Questions').slice(0, 20),
      },
    },
    {
      type: 'reply',
      reply: {
        id: 'MAIN_MENU',
        title: (isMl ? '🏠 മെയിൻ മെനു' : '🏠 Main Menu').slice(0, 20),
      },
    },
    {
      type: 'reply',
      reply: {
        id: 'END_CHAT',
        title: (isMl ? '✅ സംശയങ്ങൾ തീർന്നു' : '✅ Done / Close').slice(0, 20),
      },
    },
  ];

  if (faq.image_url) {
    await sendWhatsApp({
      to,
      type: 'image',
      image: {
        link: faq.image_url,
        caption: fullText,
      },
    });

    await sendWhatsApp({
      to,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: {
          text: isMl
            ? 'അടുത്തതായി എന്തുചെയ്യാൻ ആഗ്രഹിക്കുന്നു? 👇'
            : 'What would you like to do next? 👇',
        },
        action: { buttons: navButtons },
      },
    });
    return;
  }

  await sendWhatsApp({
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: fullText },
      action: { buttons: navButtons },
    },
  });
}

async function sendGoodbyeMessage(to, lang) {
  const isMl = lang === 'ml';
  const text = isMl
    ? `🙏 *ഷാനി മോട്ടോർ ഡ്രൈവിംഗ് സ്കൂളുമായി ബന്ധപ്പെട്ടതിന് നന്ദി!*\n\nനിങ്ങളുടെ സംശയങ്ങൾ തീർന്നുവെന്ന് കരുതുന്നു. കൂടുതൽ വിവരങ്ങൾ ആവശ്യമുണ്ടെങ്കിൽ എപ്പോൾ വേണമെങ്കിലും *"Hi"* എന്ന് മെസ്സേജ് അയക്കാവുന്നതാണ്, അല്ലെങ്കിൽ ക്ലാസ് സ്ലോട്ടുകൾ ബുക്ക് ചെയ്യാൻ *shanimds.com* സന്ദർശിക്കുക.\n\n📞 ഓഫീസ് & അന്വേഷണങ്ങൾക്ക്: *+91 99950 20650*\nസുരക്ഷിതമായ യാത്ര ആശംസിക്കുന്നു! 🚗🏍️`
    : `🙏 *Thank you for contacting Shani Motor Driving School!*\n\nWe're glad your doubts are cleared! Feel free to send *"Hi"* anytime if you have more questions, or visit *shanimds.com* to book your class slots.\n\n📞 Office & Enquiries: *+91 99950 20650*\nHave a safe drive ahead! 🚗🏍️`;

  await sendWhatsApp({ to, type: 'text', text: { body: text } });
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    if (req.query['hub.mode'] === 'subscribe' && req.query['hub.verify_token'] === VERIFY_TOKEN) {
      return res.status(200).send(req.query['hub.challenge']);
    }
    return res.status(403).send('Forbidden');
  }

  if (req.method === 'POST') {
    try {
      const value = req.body?.entry?.[0]?.changes?.[0]?.value;
      const message = value?.messages?.[0];
      if (!message) return res.status(200).send('EVENT_RECEIVED');

      const from = message.from;
      const contactName = value?.contacts?.[0]?.profile?.name || 'Student';

      const { data: session, error: sessionError } = await supabase
        .from('shani_sessions')
        .select('lang')
        .eq('phone', from)
        .maybeSingle();

      if (sessionError) {
        console.error('Supabase shani_sessions error:', sessionError);
      }

      const lang = session?.lang || 'en';

      if (message.type === 'interactive') {
        const replyId =
          message.interactive?.button_reply?.id ||
          message.interactive?.list_reply?.id;
        const replyTitle =
          message.interactive?.button_reply?.title ||
          message.interactive?.list_reply?.title ||
          replyId;

        await logContact(from, contactName, `Tapped: ${replyTitle}`);

        if (replyId === 'LANG_EN' || replyId === 'LANG_ML') {
          const chosenLang = replyId === 'LANG_ML' ? 'ml' : 'en';
          const { error: upsertError } = await supabase
            .from('shani_sessions')
            .upsert({ phone: from, lang: chosenLang, updated_at: new Date().toISOString() });

          if (upsertError) {
            console.error('Supabase session upsert error:', upsertError);
          }

          await sendCategoryMainMenu(from, chosenLang);
        } else if (replyId === 'MAIN_MENU') {
          await sendCategoryMainMenu(from, lang);
        } else if (replyId?.startsWith('CAT_')) {
          await sendCategoryQuestions(from, replyId.replace('CAT_', ''), lang);
        } else if (replyId?.startsWith('FAQ_')) {
          await sendFaqAnswer(from, replyId.replace('FAQ_', ''), lang);
        } else if (replyId === 'END_CHAT') {
          await sendGoodbyeMessage(from, lang);
        }

        return res.status(200).send('EVENT_RECEIVED');
      }

      const incomingText = message.text?.body || `[${message.type}]`;
      await logContact(from, contactName, incomingText);

      await sendWelcomeWithLanguageButtons(from);
      return res.status(200).send('EVENT_RECEIVED');
    } catch (err) {
      console.error('Webhook error:', err);
      return res.status(200).send('EVENT_RECEIVED');
    }
  }

  return res.status(405).send('Method Not Allowed');
}
