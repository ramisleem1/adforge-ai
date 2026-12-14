(function () {
  const form = document.getElementById('qualificationForm');
  const steps = [...document.querySelectorAll('.wizard-step')];
  const pills = [...document.querySelectorAll('.step-pill')];
  const progressFill = document.getElementById('stepProgressFill');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const submitBtn = document.getElementById('submitBtn');
  const btnText = submitBtn.querySelector('.btn-text');
  const btnLoader = submitBtn.querySelector('.btn-loader');
  const errorBox = document.getElementById('formError');
  const successScreen = document.getElementById('successScreen');
  const qualBadge = document.getElementById('qualBadge');

  let currentStep = 1;
  const totalSteps = steps.length;

  // Capture UTM parameters + fbclid for exact ad-level attribution
  const params = new URLSearchParams(window.location.search);
  const tracking = {
    utm_source: params.get('utm_source') || '',
    utm_campaign: params.get('utm_campaign') || '',
    utm_content: params.get('utm_content') || '',
    fbclid: params.get('fbclid') || ''
  };

  function isPixelReady() {
    const id = window.ADFORGE_CONFIG && window.ADFORGE_CONFIG.META_PIXEL_ID;
    return id && !id.startsWith('__');
  }

  // Fire ViewContent once when user starts filling the form
  let startedForm = false;
  form.addEventListener('focusin', () => {
    if (!startedForm) {
      startedForm = true;
      if (typeof window.fbq === 'function' && isPixelReady()) {
        window.fbq('track', 'ViewContent', { content_name: 'AdForge AI Application Started' });
      }
    }
  });

  function isValidUrl(val) {
    const s = (val || '').trim();
    if (!s) return false;
    return /^https?:\/\/.+\..+/i.test(s) || /(drive\.google\.com|behance\.net|youtube\.com|youtu\.be|instagram\.com|tiktok\.com|vimeo\.com|github\.io|vercel\.app|framer\.app|canva\.com)/i.test(s);
  }

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
  }

  function clearError() {
    errorBox.classList.add('hidden');
  }

  function renderStep(stepNum) {
    currentStep = stepNum;
    clearError();

    steps.forEach(s => s.classList.toggle('active', parseInt(s.dataset.step, 10) === currentStep));
    pills.forEach(p => {
      const n = parseInt(p.dataset.step, 10);
      p.classList.toggle('active', n === currentStep);
      p.classList.toggle('done', n < currentStep);
    });

    progressFill.style.width = ((currentStep / totalSteps) * 100) + '%';
    prevBtn.classList.toggle('hidden', currentStep === 1);
    nextBtn.classList.toggle('hidden', currentStep === totalSteps);
    submitBtn.classList.toggle('hidden', currentStep !== totalSteps);
  }

  function validateStep(stepNum) {
    clearError();
    const fd = new FormData(form);

    if (stepNum === 1) {
      if (!(fd.get('name') || '').trim() || !(fd.get('whatsapp') || '').trim() || !(fd.get('age') || '').trim() || !(fd.get('governorate') || '').trim()) {
        showError('يرجى استكمال الاسم، رقم الواتساب، السن، والمحافظة.');
        return false;
      }
      if (!fd.get('availability') || !fd.get('work_type') || !fd.get('english')) {
        showError('يرجى تحديد وضع التفرغ، طبيعة العمل، ومستوى اللغة الإنجليزية.');
        return false;
      }
    }

    if (stepNum === 2) {
      if (fd.getAll('tools').length === 0) {
        showError('يرجى اختيار أداة واحدة على الأقل من الأدوات التي تتقنها.');
        return false;
      }
      if (!fd.get('pc_specs')) {
        showError('يرجى اختيار مواصفات جهازك الحالي.');
        return false;
      }
    }

    if (stepNum === 3) {
      if (!isValidUrl(fd.get('portfolio_1'))) {
        showError('يرجى إدخال رابط أعمال صحيح (يبدأ بـ https:// أو رابط Drive / Behance / YouTube / Instagram).');
        return false;
      }
      if (!fd.get('role')) {
        showError('يرجى تحديد دورك الفعلي في الأعمال المرفقة.');
        return false;
      }
      if (((fd.get('consistency') || '').trim()).length < 10) {
        showError('يرجى كتابة إجابة واضحة على السؤال العملي (ثبات الشخصية والمنتج).');
        return false;
      }
    }

    if (stepNum === 4) {
      if (!(fd.get('speed') || '').trim() || !(fd.get('salary') || '').trim() || !fd.get('revisions')) {
        showError('يرجى استكمال الإنتاجية الأسبوعية، توقعات الدخل، وأسلوب التعامل مع التعديلات.');
        return false;
      }
    }

    return true;
  }

  nextBtn.addEventListener('click', () => {
    if (validateStep(currentStep)) {
      renderStep(currentStep + 1);
      document.getElementById('apply').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  prevBtn.addEventListener('click', () => {
    if (currentStep > 1) {
      renderStep(currentStep - 1);
    }
  });

  // Strict qualification engine — ONLY genuinely qualified Full-Time 22+ pros trigger Meta Pixel 'Lead'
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

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validateStep(4)) return;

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

    const evalRes = evaluateQualification(payload, toolsArr);
    const finalData = { ...payload, ...evalRes };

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

      // Fire Meta Pixel 'Lead' ONLY for genuinely qualified Full-Time 22+ pros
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

      form.classList.add('hidden');
      document.querySelector('.app-top').classList.add('hidden');
      document.querySelector('.thin-progress').classList.add('hidden');
      successScreen.classList.remove('hidden');
      qualBadge.textContent = evalRes.qualified
        ? 'ملفك مستوفي الشروط المبدئية — جاري مراجعة البورتفوليو والتواصل معك عبر واتساب.'
        : 'تم حفظ بياناتك بنجاح وسنتواصل معك في حال توفر فرص مناسبة لوضعك الحالي.';
      document.getElementById('apply').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      showError('حدث خطأ مؤقت أثناء الإرسال، يرجى المحاولة مرة أخرى.');
      submitBtn.disabled = false;
      btnText.classList.remove('hidden');
      btnLoader.classList.add('hidden');
    }
  });

  renderStep(1);
})();
