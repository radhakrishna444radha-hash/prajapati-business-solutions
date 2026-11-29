
(function () {
  const form = document.getElementById('property-submit-form');

  if (!form) return;

  const message = document.getElementById('property-form-message');
  const submitButton = document.getElementById('property-submit-button');
  const imageInput = document.getElementById('property-images');
  const videoInput = document.getElementById('property-videos');

  const config = window.PBS_CONFIG || {};

  function showMessage(text, type) {
    if (!message) return;
    message.textContent = text;
    message.className = type;
  }

  function validateFiles() {
    const images = Array.from(imageInput?.files || []);
    const videos = Array.from(videoInput?.files || []);

    const allowedImages = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    const allowedVideos = [
      'video/mp4',
      'video/webm',
      'video/quicktime'
    ];

    if (images.length > 10) {
      return 'You can upload a maximum of 10 photos.';
    }

    if (videos.length > 3) {
      return 'You can upload a maximum of 3 videos.';
    }

    for (const file of images) {
      if (!allowedImages.includes(file.type)) {
        return 'Please select only JPG, PNG or WEBP photos.';
      }

      if (file.size > 10 * 1024 * 1024) {
        return 'Each photo must be smaller than 10 MB.';
      }
    }

    for (const file of videos) {
      if (!allowedVideos.includes(file.type)) {
        return 'Please select only MP4, WEBM or MOV videos.';
      }

      if (file.size > 100 * 1024 * 1024) {
        return 'Each video must be smaller than 100 MB.';
      }
    }

    const totalSize = [...images, ...videos]
      .reduce((total, file) => total + file.size, 0);

    if (totalSize > 150 * 1024 * 1024) {
      return 'Total upload size must be under 150 MB.';
    }

    return '';
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();

    showMessage('', '');

    if (!config.SUPABASE_URL || !config.SUPABASE_ANON_KEY) {
      showMessage('Website configuration is missing. Please contact us.', 'error');
      return;
    }

    const fileError = validateFiles();

    if (fileError) {
      showMessage(fileError, 'error');
      return;
    }

    const formData = new FormData(form);
    const turnstileToken = formData.get('cf-turnstile-response');

    if (!turnstileToken) {
      showMessage('Please complete the security verification.', 'error');
      return;
    }

    const originalButtonText = submitButton
      ? submitButton.textContent
      : '';

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Submitting...';
    }

    showMessage('Please wait. Your property is being submitted...', 'info');

    try {
      const response = await fetch(
        `${config.SUPABASE_URL}/functions/v1/submit-property`,
        {
          method: 'POST',
          headers: {
            apikey: config.SUPABASE_ANON_KEY
          },
          body: formData
        }
      );

      let result = {};

      try {
        result = await response.json();
      } catch {
        throw new Error('Unexpected server response. Please try again.');
      }

      if (!response.ok) {
        throw new Error(
          result.error || 'Property submission failed. Please try again.'
        );
      }

      form.reset();

      if (window.turnstile) {
        window.turnstile.reset();
      }

      showMessage(
        result.message || 'Your property has been submitted for review.',
        'success'
      );

    } catch (error) {
      console.error('Property submission error:', error);

      showMessage(
        error.message || 'Something went wrong. Please try again later.',
        'error'
      );

      if (window.turnstile) {
        window.turnstile.reset();
      }

    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = originalButtonText || 'Submit Property for Review';
      }
    }
  });

})();
