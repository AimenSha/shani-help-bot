import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export default async function handler(req, res) {
  const adminKey = req.headers['x-admin-password'];
  if (!adminKey || adminKey !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid admin password' });
  }

  if (req.method === 'GET') {
    const [{ data: categories, error: catErr }, { data: faqs, error: faqErr }] = await Promise.all([
      supabase.from('shani_categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('shani_faqs').select('*').order('sort_order', { ascending: true }),
    ]);
        if (catErr || faqErr) {
      console.error('FAQS_DB_ERR:', JSON.stringify(catErr || faqErr));
      return res.status(500).json({ error: (catErr || faqErr).message });
    }
    return res.status(200).json({ categories, faqs });
  }

  if (req.method === 'POST') {
    const { data, error } = await supabase
      .from('shani_faqs')
      .insert([req.body])
      .select()
      .single();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(201).json(data);
  }

  if (req.method === 'PUT') {
    const { id, ...updates } = req.body;
    const { data, error } = await supabase
      .from('shani_faqs')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json(data);
  }

  if (req.method === 'DELETE') {
    const { id } = req.query;
    const { error } = await supabase.from('shani_faqs').delete().eq('id', id);
    if (error) return res.status(500).json({ error: error.message });
    return res.status(200).json({ deleted: true });
  }

  return res.status(405).send('Method Not Allowed');
}
