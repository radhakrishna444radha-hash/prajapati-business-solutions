
document.addEventListener('DOMContentLoaded', async function () {
  const container = document.getElementById('property-details-container');

  if (!container) {
    console.error('Property details container is missing.');
    return;
  }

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

  async function loadProperty() {
    try {
      if (!window.supabase || !window.PBS_CONFIG) {
        throw new Error('Supabase configuration is missing.');
      }

      const params = new URLSearchParams(window.location.search);
      const propertyId = params.get('id');

      if (!propertyId) {
        throw new Error('Property ID is missing. Please open a property from the listings page.');
      }

      const db = window.supabase.createClient(
        window.PBS_CONFIG.SUPABASE_URL,
        window.PBS_CONFIG.SUPABASE_ANON_KEY
      );

      const { data: property, error } = await db
        .from('properties')
        .select('id,title,description,property_type,listing_type,city,state,address,price,area_sqft,bedrooms,bathrooms,created_at')
        .eq('id', propertyId)
        .eq('review_status', 'approved')
        .eq('is_published', true)
        .eq('status', 'available')
        .maybeSingle();

      if (error) throw error;

      if (!property) {
        throw new Error('This property is unavailable or has not been approved.');
      }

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
            property_ids: [property.id]
          })
        }
      );

      if (!mediaResponse.ok) {
        throw new Error('Property photos and videos could not be loaded.');
      }

      const mediaResult = await mediaResponse.json();

      if (!mediaResult.success) {
        throw new Error('Property media could not be loaded.');
      }

      const media = mediaResult.media || [];

      media.sort((a, b) => {
        if (a.is_cover !== b.is_cover) {
          return a.is_cover ? -1 : 1;
        }

        return (a.sort_order || 0) - (b.sort_order || 0);
      });

      let galleryHTML = '';

      if (media.length) {
        galleryHTML = media.map(item => {
          if (!item.url) return '';

          if (item.media_type === 'image') {
            return `
              <img
                src="${safe(item.url)}"
                alt="${safe(property.title)}"
                loading="lazy"
              >
            `;
          }

          if (item.media_type === 'video') {
            return `
              <video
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

      if (!galleryHTML) {
        galleryHTML = `
          <div class="property-photo-placeholder">
            Property photos are currently unavailable.
          </div>
        `;
      }

      const enquiryURL =
        'enquiry.html?service=property' +
        '&property_id=' + encodeURIComponent(property.id) +
        '&property_title=' + encodeURIComponent(property.title || '');

      container.innerHTML = `
        <article class="property-details-card">

          <span class="property-tag">
            ${safe(property.listing_type)}
          </span>

          <span class="property-tag">
            ${safe(property.property_type)}
          </span>

          <h1 class="property-details-title">
            ${safe(property.title)}
          </h1>

          <p class="property-details-location">
            ${safe(property.city)}, ${safe(property.state)}
          </p>

          <p class="property-details-price">
            ${safe(formatPrice(property.price))}
          </p>

          <div class="property-details-meta">

            ${property.area_sqft ? `
              <div class="property-meta-item">
                <strong>Area:</strong>
                ${safe(property.area_sqft)} sq. ft.
              </div>
            ` : ''}

            ${property.bedrooms ? `
              <div class="property-meta-item">
                <strong>Bedrooms:</strong>
                ${safe(property.bedrooms)}
              </div>
            ` : ''}

            ${property.bathrooms ? `
              <div class="property-meta-item">
                <strong>Bathrooms:</strong>
                ${safe(property.bathrooms)}
              </div>
            ` : ''}

          </div>

          <h2 class="property-section-title">
            Photos and Videos
          </h2>

          <div class="property-gallery">
            ${galleryHTML}
          </div>

          <h2 class="property-section-title">
            Property Description
          </h2>

          <div class="property-description">
            ${safe(property.description || 'No description available.')}
          </div>

          <h2 class="property-section-title">
            Property Location
          </h2>

          <p class="property-details-location">
            ${safe(property.address || '')}
            ${property.address ? ', ' : ''}
            ${safe(property.city)}, ${safe(property.state)}
          </p>

          <a
            class="property-enquiry-button"
            href="${safe(enquiryURL)}"
          >
            Enquire About This Property
          </a>

        </article>
      `;

      container.querySelectorAll('img, video').forEach(element => {
        element.addEventListener('error', function () {
          const placeholder = document.createElement('div');
          placeholder.className = 'property-photo-placeholder';
          placeholder.textContent = 'Media unavailable';
          element.replaceWith(placeholder);
        });
      });

    } catch (error) {
      console.error('Property details error:', error);

      container.innerHTML = `
        <div class="property-error">
          <h2>Unable to load property details</h2>
          <p>${safe(error.message)}</p>
          <a href="property-listings.html">
            Back to Properties
          </a>
        </div>
      `;
    }
  }

  const yearElement = document.getElementById('current-year');

  if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
  }

  await loadProperty();
});
s