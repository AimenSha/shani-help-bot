import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '6mb',
    },
  },
};

export default async function handler(req, res) {
  const adminPassword = req.headers['x-admin-password'];
  if (!adminPassword || adminPassword !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid admin password' });
  }

  try {
    if (req.method === 'GET') {
      const [
        { data: categories, error: catErr },
        { data: faqs, error: faqErr },
        { data: logs, error: logErr },
        { data: settingsRows }
      ] = await Promise.all([
        supabase.from('shani_categories').select('*').order('sort_order', { ascending: true }),
        supabase.from('shani_faqs').select('*').order('sort_order', { ascending: true }),
        supabase.from('shani_logs').select('*').order('created_at', { ascending: false }).limit(50),
        supabase.from('shani_settings').select('*')
      ]);

      if (catErr || faqErr || logErr) {
        return res.status(500).json({ error: (catErr || faqErr || logErr).message });
      }

      const settings = {};
      (settingsRows || []).forEach(r => { settings[r.key] = r.value; });

      return res.status(200).json({ categories, faqs, logs, settings });
    }

    if (req.method === 'POST') {
      if (req.body.type === 'upload') {
        const { base64Data, contentType, fileName } = req.body;
        if (!base64Data) return res.status(400).json({ error: 'No image data provided' });

        const ext = (fileName?.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '');
        const path = `faq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const buffer = Buffer.from(base64Data, 'base64');

        const { error: uploadErr } = await supabase.storage
          .from('shani-media')
          .upload(path, buffer, {
            contentType: contentType || 'image/jpeg',
            upsert: false,
          });

        if (uploadErr) return res.status(500).json({ error: uploadErr.message });

        const { data: pub } = supabase.storage.from('shani-media').getPublicUrl(path);
        return res.status(200).json({ image_url: pub.publicUrl });
      }

            if (req.body.type === 'category') {
        const { title_en, title_ml, desc_en, desc_ml, sort_order } = req.body;
        const { data, error } = await supabase
          .from('shani_categories')
          .insert([{
            title_en,
            title_ml,
            desc_en: desc_en || '',
            desc_ml: desc_ml || '',
            sort_order: Number(sort_order) || 99
          }])
          .select();

        if (error) return res.status(500).json({ error: error.message });
        return res.status(200).json({ category: data[0] });
      }

            const { category_id, question_en, menu_title_en, answer_en, question_ml, menu_title_ml, answer_ml, image_url } = req.body;
      const { data, error } = await supabase
        .from('shani_faqs')
        .insert([{
          category_id,
          question_en,
          menu_title_en,
          answer_en,
          question_ml,
          menu_title_ml,
          answer_ml,
          image_url: image_url || null
        }])
        .select();

      if (error) return res.status(500).json({ error: error.message });
      return res.status(200).json({ faq: data[0] });
    }

    if (req.method === 'PUT') {
      if (req.body.type === 'settings') {
        const { greeting_en, greeting_ml } = req.body;
        const { error } = await supabase
          .from('shani_settings')
          .upsert([
            { key: 'greeting_en', value: greeting_en },
            { key: 'greeting_ml', value: greeting_ml }
          ]);

        if (error) return res.status(500).json({ error: error.message });
        return res.status(200).json({ saved: true });
      }
   if (req.body.type === 'category') {
          const { id, title_en, title_ml, desc_en, desc_ml } = req.body;
     const { data, error } = await supabase
       .from('shani_categories')
       .update({
         title_en,
         title_ml,
         desc_en: desc_en || '',
         desc_ml: desc_ml || ''
       })
       .eq('id', id)
       .select();

     if (error) return res.status(500).json({ error: error.message });
     return res.status(200).json({ category: data[0] });
   }
           const { id, category_id, question_en, menu_title_en, answer_en, question_ml, menu_title_ml, answer_ml, image_url } = req.body;
      const { data, error } = await supabase
        .from('shani_faqs')
        .update({
          category_id,
          question_en,
          menu_title_en,
          answer_en,
          question_ml,
          menu_title_ml,
          answer_ml,
          image_url: image_url || null
        })
        .eq('id', id)
        .select();

      if (error) return res.status(500).json({ error: error.message });
      return res.status(200).json({ faq: data[0] });
    }

     if (req.method === 'DELETE') {
   const { id, type } = req.body;
   if (type === 'category') {
     const { error } = await supabase.from('shani_categories').delete().eq('id', id);
     if (error) return res.status(500).json({ error: error.message });
     return res.status(200).json({ deleted: true });
   }

   const { error } = await supabase.from('shani_faqs').delete().eq('id', id);
   if (error) return res.status(500).json({ error: error.message });
   return res.status(200).json({ deleted: true });
 }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
