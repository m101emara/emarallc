/*
 * Emara AI site behaviour.
 *
 * Everything here is progressive enhancement. With JavaScript off the page
 * renders in full (the `no-js` class on <html> keeps .reveal visible) and the
 * contact form falls back to the plain mailto link next to it.
 */
(function () {
  'use strict';

  var CONTACT_ADDRESS = 'info@emarallc.us';
  var MAX_MESSAGE_LENGTH = 800;
  // Mail clients truncate mailto: URLs at roughly 2000 characters.
  var MAX_MAILTO_LENGTH = 1900;
  var MAX_FIELD_LENGTH = 120;

  document.documentElement.classList.remove('no-js');

  // .slice() cuts UTF-16 code units: trimming emoji or rare CJK text can
  // leave a lone surrogate. Trim by code point instead.
  var trimChars = function (value, limit) {
    return Array.from(value).slice(0, Math.max(0, limit)).join('');
  };

  function showAllReveals() {
    var items = document.querySelectorAll('.reveal');
    for (var i = 0; i < items.length; i += 1) {
      items[i].classList.add('visible');
    }
  }

  function setupReveals() {
    var items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      showAllReveals();
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14 });

    items.forEach(function (item) {
      observer.observe(item);
    });

    // Anything already on screen shows without waiting for a scroll event.
    window.setTimeout(function () {
      items.forEach(function (item) {
        var box = item.getBoundingClientRect();
        if (box.top < window.innerHeight && box.bottom > 0) {
          item.classList.add('visible');
        }
      });
    }, 300);
  }

  try {
    setupReveals();
  } catch (error) {
    showAllReveals();
  }

  // Decorative typing loop in the hero card. Never allowed to break the page.
  try {
    var typedOutput = document.getElementById('typed-output');
    if (typedOutput) {
      var phrases = [
        'AI: Likely binder rigidity + solvent ratio imbalance. Recommend plasticizer adjustment and staged cure profile.',
        'AI: Top risk indicators: humidity variance, rapid cure cycle, and high film stress in current batch.',
        'AI: Suggested action plan generated with references from historical defects and technical documents.'
      ];
      var phraseIndex = 0;
      window.setInterval(function () {
        phraseIndex = (phraseIndex + 1) % phrases.length;
        typedOutput.textContent = phrases[phraseIndex];
      }, 3800);
    }
  } catch (error) {
    // The static first line stays in place.
  }

  // Deck share link. Built from the current page URL so it keeps any path
  // prefix the site is served under.
  try {
    var deckUrlEl = document.getElementById('deckUrl');
    var copyDeckBtn = document.getElementById('copyDeckLink');
    var absoluteDeckUrl = new URL('pitch-deck.html', window.location.href).href;

    if (deckUrlEl) {
      deckUrlEl.textContent = absoluteDeckUrl;
    }

    if (copyDeckBtn) {
      copyDeckBtn.addEventListener('click', function () {
        var reset = function (label) {
          copyDeckBtn.textContent = label;
          window.setTimeout(function () {
            copyDeckBtn.textContent = 'Copy Share Link';
          }, 1400);
        };

        if (!navigator.clipboard) {
          reset('Copy Failed');
          return;
        }

        navigator.clipboard.writeText(absoluteDeckUrl).then(function () {
          reset('Copied');
        }, function () {
          reset('Copy Failed');
        });
      });
    }
  } catch (error) {
    // Without the script the deck link is still a normal <a href>.
  }

  // Contact form: builds a mailto: draft, with a visible fallback address when
  // the mail app does not open.
  try {
    var investorForm = document.getElementById('investorForm');
    var formStatus = document.getElementById('formStatus');
    var messageField = document.getElementById('demoMessage');
    var messageCount = document.getElementById('messageCount');
    var fallbackBox = document.getElementById('mailtoFallback');
    var copyBodyBtn = document.getElementById('copyRequestBody');
    var lastRequestBody = '';

    if (messageField) {
      messageField.setAttribute('maxlength', String(MAX_MESSAGE_LENGTH));
    }

    var updateCount = function () {
      if (messageField && messageCount) {
        messageCount.textContent = messageField.value.length + ' / ' + MAX_MESSAGE_LENGTH;
      }
    };

    if (messageField) {
      updateCount();
      messageField.addEventListener('input', updateCount);
    }

    var buildBody = function (fields) {
      return [
        'Hello Emara AI Team,',
        '',
        'I would like to request an investor demo.',
        '',
        'Name: ' + fields.fullName,
        'Work Email: ' + fields.workEmail,
        'Company: ' + (fields.companyName || 'Not provided'),
        'Role: ' + (fields.roleName || 'Not provided'),
        '',
        'Demo Focus:',
        fields.demoMessage || 'General platform overview',
        '',
        // Origin and path only: query strings and fragments stay out of the email.
        // The Source URL is a field so the shrink loop below can trim its path.
        'Source URL: ' + (fields.sourceUrl ||
          window.location.origin + window.location.pathname)
      ].join('\n');
    };

    if (investorForm) {
      investorForm.addEventListener('submit', function (event) {
        event.preventDefault();

        try {
          var readField = function (id, limit) {
            var el = document.getElementById(id);
            return el ? trimChars(el.value.trim(), limit) : '';
          };

          var fields = {
            fullName: readField('fullName', MAX_FIELD_LENGTH),
            workEmail: readField('workEmail', MAX_FIELD_LENGTH + 40),
            companyName: readField('companyName', MAX_FIELD_LENGTH),
            roleName: readField('roleName', MAX_FIELD_LENGTH),
            demoMessage: readField('demoMessage', MAX_MESSAGE_LENGTH),
            sourceUrl: window.location.origin + window.location.pathname
          };

          var buildMailto = function () {
            var subject = 'Investor Demo Request - ' +
              (trimChars(fields.companyName, 60) || 'Interested Organization');
            return 'mailto:' + CONTACT_ADDRESS +
              '?subject=' + encodeURIComponent(subject) +
              '&body=' + encodeURIComponent(buildBody(fields));
          };

          // Non-Latin text grows up to nine times when percent-encoded, so cap
          // the encoded URL, not the character count. Shorten the free-text
          // answer first, then the optional fields, then the work email, the
          // name, and finally the Source URL path (trimmed from the end, so
          // the path goes before the origin), re-checking after every cut,
          // rather than hand the mail client a URL it will silently cut off.
          var mailto = buildMailto();
          var shrinkOrder = ['demoMessage', 'roleName', 'companyName', 'workEmail', 'fullName', 'sourceUrl'];
          for (var k = 0; k < shrinkOrder.length && mailto.length > MAX_MAILTO_LENGTH; k += 1) {
            var key = shrinkOrder[k];
            while (mailto.length > MAX_MAILTO_LENGTH && fields[key].length > 0) {
              fields[key] = trimChars(fields[key], Array.from(fields[key]).length - 20);
              mailto = buildMailto();
            }
          }

          lastRequestBody = buildBody(fields);
          window.location.href = mailto;
          if (formStatus) {
            formStatus.textContent = 'Opening your email app with a prefilled investor request...';
          }
          if (fallbackBox) {
            fallbackBox.hidden = false;
          }
        } catch (error) {
          if (formStatus) {
            formStatus.textContent = 'Something went wrong building the email. Please write to ' +
              CONTACT_ADDRESS + ' directly.';
          }
          if (fallbackBox) {
            fallbackBox.hidden = false;
          }
        }
      });
    }

    if (copyBodyBtn) {
      copyBodyBtn.addEventListener('click', function () {
        var text = lastRequestBody || buildBody({
          fullName: '', workEmail: '', companyName: '', roleName: '', demoMessage: ''
        });

        if (!navigator.clipboard) {
          copyBodyBtn.textContent = 'Copy Failed';
          return;
        }

        navigator.clipboard.writeText(text).then(function () {
          copyBodyBtn.textContent = 'Copied';
          window.setTimeout(function () {
            copyBodyBtn.textContent = 'Copy request text';
          }, 1400);
        }, function () {
          copyBodyBtn.textContent = 'Copy Failed';
        });
      });
    }
  } catch (error) {
    // The "Email Directly" link next to the button still works.
  }
})();
