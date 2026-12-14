(function () {
  const form = document.getElementById('qualificationForm');
  const errorBox = document.getElementById('formError');
  const submitBtn = document.getElementById('submitBtn');
  const btnText = submitBtn.querySelector('.btn-text');
  const btnLoader = submitBtn.querySelector('.btn-loader');
  const progressFill = document.getElementById('progressFill');
  const progressText = document.getElementById('progressText');
  const successScreen = document.getElementById('successScreen');
  const qualBadge = document.getElementById('qualBadge');

  // Capture UTM parameters + fbclid for exact ad-level attribution
  const params = new URLSearchParams(window.location.search);
  const tracking = {
    utm_source: params.get('utm_source') || '',
    utm_campaign: params.get('utm_campaign') || '',
    utm_content: params.get('utm_content') || '',
    fbclid: params.get('fbclid') || ''
  };

  // Fire ViewContent once when user starts filling the form
  let startedForm = false;
  form.addEventListener('focusin', () => {
    if (!startedForm) {
      startedForm = true;
      if (typeof window.fbq === 'function' && isPixelReady()) {
        window.fbq('track', 'ViewContent', { content_name: 'AdForge AI Long Form Started' });
      }
    }
  });

  function isPixelReady() {
    const id = window.ADFORGE_CONFIG && window.ADFORGE_CONFIG.META_PIXEL_ID;
    return id && !id.startsWith('__');
  }

  // Progress bar updater
  const requiredNames = ['name', 'whatsapp', 'age', 'governorate', 'availability', 'work_type', 'english', 'pc_specs', 'portfolio_1', 'role', 'consistency', 'speed', 'salary', 'revisions'];
  function updateProgress() {
    let filled = 0;
    requiredNames.forEach(n => {
      const els = form.querySelectorAll(`[name="${n}"]`);
      if (!els.length) return;
      if (els[0].type === 'radio') {
        if ([...els].some(r => r.checked)) filled++;
      } else if (els[0].value.trim()) {
        filled++;
      }
    });
    const toolsCount = form.querySelectorAll('input[name="tools"]:checked').length;
    if (toolsCount > 0) filled++;
    const pct = Math.round((filled / (requiredNames.length + 1)) * 100);
    progressFill.style.width = pct + '%';
    progressText.textContent = pct + '% مكتمل';
  }
  form.addEventListener('input', updateProgress);
  form.addEventListener('change', updateProgress);

  function isValidUrl(val) {
    const s = (val || '').trim();
    if (!s) return false;
    return /^https?:\/\/.+\..+/i.test(s) || /(drive\.google\.com|behance\.net|youtube\.com|youtu\.be|instagram\.com|tiktok\.com|vimeo\.com|github\.io|vercel\.app|framer\.app|canva\.com)/i.test(s);
  }

  // Strict qualification engine — ONLY truly qualified pros trigger Meta Pixel 'Lead'
  function evaluateQualification(payload, toolsArr) {
    const reasons = [];
    const ageNum = parseInt(payload.age, 10) || 0;
    if (ageNum < 22) reasons.push('أقل من 22 سنة');
    if (!payload.availability.includes('Full-time')) reasons.push('غير متفرغ Full-Time');
    if (!payload.work_type.includes('فرد')) reasons.push('شركة/Agency');
    if (payload.english === 'مبتدئ') reasons.push('إنجليزي مبتدئ');
    if (!isValidUrl(payload.portfolio_1)) reasons.push('بدون لينك بورتفوليو صالح');
    if (toolsArr.length < 2) reasons.push('أقل من أداتين احترافيتين');
    if ((payload.consistency || '').trim().length < 20) reasons.push('إجابة ثبات الشخصية قصيرة جداً');

    // Compute 100-pt preview score
    let score = 0;
    if (isValidUrl(payload.portfolio_1)) score += 20;
    if (payload.availability.includes('Full-time')) score += 15;
    if (payload.work_type.includes('فرد')) score += 5;
    score += Math.min(20, toolsArr.length * 3 + (toolsArr.length >= 6 ? 2 : 0));
    if (payload.english.includes('عالي')) score += 15;
    else if (payload.english.includes('متوسط')) score += 7;
    if (payload.revisions.includes('عادي جداً')) score += 5;
    if (payload.role.includes('بالكامل')) score += 5;
    if ((payload.consistency || '').trim().length >= 30) score += 7;
    if ((payload.adv_tools || '').trim().length > 2) score += 4;
    if (payload.pc_specs.includes('قوي')) score += 4;
    if (ageNum > 0 && ageNum < 22) score = Math.max(0, score - 12);

    return {
      qualified: reasons.length === 0,
      disqualify_reason: reasons.join(' | '),
      score_preview: Math.min(100, score)
    };
  }

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
    errorBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorBox.classList.add('hidden');

    // Collect form data
    const fd = new FormData(form);
    const toolsArr = fd.getAll('tools');
    const payload = {
      name: (fd.get('name') || '').trim(),
      whatsapp: (fd.get('whatsapp') || '').trim(),
      age: (fd.get('age') || '').trim(),
      governorate: (fd.get('governorate') || '').trim(),
      availability: fd.get('availability') || '',
      work_type: fd.get('work_type') || '',
      english: fd.get('english') || '',
      pc_specs: fd.get('pc_specs') || '',
      tools: toolsArr.join(', '),
      adv_tools: (fd.get('adv_tools') || '').trim(),
      portfolio_1: (fd.get('portfolio_1') || '').trim(),
      portfolio_2: (fd.get('portfolio_2') || '').trim(),
      role: fd.get('role') || '',
      consistency: (fd.get('consistency') || '').trim(),
      speed: (fd.get('speed') || '').trim(),
      salary: (fd.get('salary') || '').trim(),
      revisions: fd.get('revisions') || '',
      achievement: (fd.get('achievement') || '').trim(),
      ...tracking
    };

    // Required validation
    if (!payload.name || !payload.whatsapp || !payload.age || !payload.governorate) {
      return showError('يرجى استكمال البيانات الأساسية (الاسم، الواتساب، السن، المحافظة).');
    }
    if (!payload.availability || !payload.work_type || !payload.english || !payload.pc_specs) {
      return showError('يرجى تحديد التفرغ وطبيعة الشغل ومستوى الإنجليزي ومواصفات الجهاز.');
    }
    if (toolsArr.length === 0) {
      return showError('يرجى اختيار أداة واحدة على الأقل من الأدوات اللي بتشتغل بيها.');
    }
    if (!isValidUrl(payload.portfolio_1)) {
      return showError('يرجى إدخال لينك بورتفوليو صحيح (يبدأ بـ https:// أو لينك Drive / Behance / YouTube / IG).');
    }
    if (!payload.role || payload.consistency.length < 10 || !payload.speed || !payload.salary || !payload.revisions) {
      return showError('يرجى استكمال إجابات القسم الفني والسرعة وتوقعات الدخل.');
    }

    const evalRes = evaluateQualification(payload, toolsArr);
    const finalData = { ...payload, ...evalRes };

    // Disable button
    submitBtn.disabled = true;
    btnText.classList.add('hidden');
    btnLoader.classList.remove('hidden');

    try {
      const webhook = window.ADFORGE_CONFIG && window.ADFORGE_CONFIG.WEBHOOK_URL;
      if (webhook && !webhook.startsWith('__')) {
        await fetch(webhook, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(finalData)
        });
      }

      // CRITICAL: Fire Meta Pixel 'Lead' ONLY for genuinely qualified Full-Time 22+ pros!
      if (typeof window.fbq === 'function' && isPixelReady()) {
        if (evalRes.qualified) {
          window.fbq('track', 'Lead', {
            content_name: 'Qualified AI Video Editor',
            value: 10,
            currency: 'USD'
          });
        } else {
          window.fbq('trackCustom', 'UnqualifiedSubmission', {
            reason: evalRes.disqualify_reason
          });
        }
      }

      // Show Success Screen
      form.classList.add('hidden');
      document.querySelector('.form-header').classList.add('hidden');
      successScreen.classList.remove('hidden');
      qualBadge.textContent = evalRes.qualified
        ? '🎯 ملفك مستوفي الشروط المبدئية — جاري مراجعة البورتفوليو والتواصل معك قريباً!'
        : '📋 تم حفظ بياناتك في قاعدة البيانات وسنتواصل معك في حال توفر فرص مناسبة لوضعك الحالي.';
      successScreen.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      showError('حصل خطأ بسيط أثناء الإرسال — حاول تاني بعد ثواني.');
      submitBtn.disabled = false;
      btnText.classList.remove('hidden');
      btnLoader.classList.add('hidden');
    }
  });
})();
