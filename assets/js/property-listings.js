
document.addEventListener('DOMContentLoaded', async function () {
  const container = document.getElementById('property-listings-container');
  const searchInput = document.getElementById('property-search');
  const listingFilter = document.getElementById('listing-filter');
  const cityFilter = document.getElementById('city-filter');
  const countElement = document.getElementById('property-count');

  if (!container || !searchInput || !listingFilter || !cityFilter || !countElement) {
    console.error('Property listing HTML elements are missing.');
    return;
  }

  let allProperties = [];
  let allMedia = [];

  function safe(value) {
    return String(value ?? '').replace(/[&<>"']/g, function (char) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[char];
    });
  }

  function formatPrice(price) {
    if (!price || Number(price) <= 0) {
      return 'Contact for price';
    }

    return '₹' + Number(price).toLocaleString('en-IN');
  }

  function getPropertyMedia(propertyId) {
    return allMedia
      .filter(media => media.property_id === propertyId)
      .sort((a, b) => {
        if (a.is_cover !== b.is_cover) {
          return a.is_cover ? -1 : 1;
        }
        return (a.sort_order || 0) - (b.sort_order || 0);
      });
  }

  function renderProperties() {
    const search = searchInput.value.trim().toLowerCase();
    const listing = listingFilter.value;
    const city = cityFilter.value;

    const filtered = allProperties.filter(property => {
      const searchText = [
        property.title,
        property.city,
        property.state,
        property.property_type,
        property.address,
        property.description
      ].join(' ').toLowerCase();

      return (
        (!search || searchText.includes(search)) &&
        (!listing || property.listing_type === listing) &&
        (!city || property.city === city)
      );
    });

    countElement.textContent =
      filtered.length +
      (filtered.length === 1 ? ' property found' : ' properties found');

    if (!filtered.length) {
      container.innerHTML = `
        <div class="empty">
          <h2>No matching properties found</h2>
          <p>Try changing your search or filters.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="property-grid">
        ${filtered.map(property => {
          const media = getPropertyMedia(property.id);

          let mediaHTML = '';

          if (media.length > 0) {
            mediaHTML = media.map(item => {
              if (!item.url) return '';

              if (item.media_type === 'image') {
                return `
                  <img
                    class="property-photo"
                    src="${safe(item.url)}"
                    alt="${safe(property.title)}"
                    loading="lazy"
                  >
                `;
              }

              if (item.media_type === 'video') {
                return `
                  <video
                    class="property-photo"
                    src="${safe(item.url)}"
                    controls
                    playsinline
                    preload="metadata"
                  ></video>
                `;
              }

              return '';
            }).join('');
          }

          if (!mediaHTML) {
            mediaHTML = `
              <div class="property-photo-placeholder">
                Property photo unavailable
              </div>
            `;
          }

          return `
            <article class="property-card">

              <div class="property-media-list">
                ${mediaHTML}
              </div>

              <div class="property-content">

                <span class="property-tag">
                  ${safe(property.listing_type)}
                </span>

                <span class="property-tag">
                  ${safe(property.property_type)}
                </span>

                <h2>${safe(property.title)}</h2>

                <p class="property-meta">
                  <strong>Location:</strong>
                  ${safe(property.city)}, ${safe(property.state)}
                </p>

                <p class="property-price">
                  ${safe(formatPrice(property.price))}
                </p>

                ${property.area_sqft ? `
                  <p class="property-meta">
                    <strong>Area:</strong>
                    ${safe(property.area_sqft)} sq. ft.
                  </p>
                ` : ''}

                ${property.bedrooms ? `
                  <p class="property-meta">
                    <strong>Bedrooms:</strong>
                    ${safe(property.bedrooms)}
                  </p>
                ` : ''}

                ${property.bathrooms ? `
                  <p class="property-meta">
                    <strong>Bathrooms:</strong>
                    ${safe(property.bathrooms)}
                  </p>
                ` : ''}

                ${property.description ? `
                  <p class="property-description">
                    ${safe(
                      property.description.length > 160
                        ? property.description.substring(0, 160) + '...'
                        : property.description
                    )}
                  </p>
                ` : ''}

                <div class="property-card-actions">

                  <a
                    class="btn btn-primary"
                    href="property-details.html?id=${encodeURIComponent(property.id)}"
                  >
                    View Details
                  </a>

                  <a
                    class="btn btn-primary"
                    href="enquiry.html?service=property"
                  >
                    Enquire Now
                  </a>

                </div>

              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;

    container.querySelectorAll('.property-photo').forEach(mediaElement => {
      mediaElement.addEventListener('error', function () {
        const placeholder = document.createElement('div');
        placeholder.className = 'property-photo-placeholder';
        placeholder.textContent = 'Media unavailable';
        mediaElement.replaceWith(placeholder);
      });
    });
  }

  try {
    if (!window.supabase || !window.PBS_CONFIG) {
      throw new Error('Supabase library or configuration is missing.');
    }

    const db = window.supabase.createClient(
      window.PBS_CONFIG.SUPABASE_URL,
      window.PBS_CONFIG.SUPABASE_ANON_KEY
    );

    const { data, error } = await db
      .from('properties')
      .select('id,title,description,property_type,listing_type,city,state,address,price,area_sqft,bedrooms,bathrooms,created_at')
      .eq('review_status', 'approved')
      .eq('is_published', true)
      .eq('status', 'available')
      .order('created_at', { ascending: false });

    if (error) throw error;

    allProperties = data || [];

    if (!allProperties.length) {
      container.innerHTML = `
        <div class="empty">
          <h2>No properties available right now</h2>
          <p>Please contact us if you are looking to buy, sell, rent or lease.</p>
        </div>
      `;

      countElement.textContent = '0 properties found';
      return;
    }

    const propertyIds = allProperties.map(property => property.id);
    allMedia = [];

    for (let i = 0; i < propertyIds.length; i += 50) {
      const batch = propertyIds.slice(i, i + 50);

      const mediaResponse = await fetch(
        window.PBS_CONFIG.SUPABASE_URL +
          '/functions/v1/public-property-media',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': window.PBS_CONFIG.SUPABASE_ANON_KEY
          },
          body: JSON.stringify({
            property_ids: batch
          })
        }
      );

      if (!mediaResponse.ok) {
        throw new Error('Unable to load property photos and videos.');
      }

      const mediaResult = await mediaResponse.json();

      if (!mediaResult.success) {
        throw new Error('Property media could not be loaded.');
      }

      allMedia.push(...(mediaResult.media || []));
    }

    const cities = [...new Set(
      allProperties
        .map(property => property.city)
        .filter(Boolean)
    )].sort();

    cities.forEach(city => {
      const option = document.createElement('option');
      option.value = city;
      option.textContent = city;
      cityFilter.appendChild(option);
    });

    searchInput.addEventListener('input', renderProperties);
    listingFilter.addEventListener('change', renderProperties);
    cityFilter.addEventListener('change', renderProperties);

    renderProperties();

  } catch (error) {
    console.error('Property loading error:', error);

    container.innerHTML = `
      <div class="empty">
        <h2>Unable to load properties</h2>
        <p>Please try again later or contact us.</p>
      </div>
    `;

    countElement.textContent = 'Properties could not be loaded';
  }
});
  .property-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
}

.property-card-actions a {
  flex: 1;
  text-align: center;
  min-width: 120px;
}