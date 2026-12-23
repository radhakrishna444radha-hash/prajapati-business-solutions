document.addEventListener('DOMContentLoaded', async function () {
  const container = document.getElementById('property-listings-container');

  try {
    const db = window.supabase.createClient(
      window.PBS_CONFIG.SUPABASE_URL,
      window.PBS_CONFIG.SUPABASE_ANON_KEY
    );

    const { data, error } = await db
      .from('properties')
      .select('*')
      .eq('review_status', 'approved')
      .eq('is_published', true)
      .eq('status', 'available')
      .order('created_at', { ascending: false });

    if (error) throw error;

    if (!data || data.length === 0) {
      container.innerHTML = '<p>No available properties right now.</p>';
      return;
    }

    container.innerHTML = data.map(p => `
      <div class="card" style="padding:20px; margin-bottom:20px;">
        <h2>${p.title || ''}</h2>
        <p>${p.city || ''}, ${p.state || ''}</p>
        <p>${p.property_type || ''} · ${p.listing_type || ''}</p>
        <p>Price: ${p.price ? '₹' + Number(p.price).toLocaleString('en-IN') : 'Contact for price'}</p>
        <p>${p.description || ''}</p>
        <a class="btn btn-primary" href="enquiry.html?service=property">Enquire Now</a>
      </div>
    `).join('');

  } catch (error) {
    console.error(error);
    container.innerHTML = '<p>Unable to load properties. Please try again later.</p>';
  }
});