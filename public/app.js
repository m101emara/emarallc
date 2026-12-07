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
    var fullDraftText = document.getElementById('fullDraftText');
    var fullDraftLabel = document.getElementById('fullDraftLabel');
    var lastRequestBody = '';

    // Shows the full, untrimmed draft on the page (used when the mailto had
    // to be shortened, or when building the email failed).
    var showFullDraft = function () {
      if (fullDraftText) {
        fullDraftText.value = lastRequestBody;
        fullDraftText.hidden = false;
      }
      if (fullDraftLabel) {
        fullDraftLabel.hidden = false;
      }
    };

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

    var buildBody = function (fields, truncated) {
      var lines = [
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
        // An empty string means "deliberately trimmed away", not "missing":
        // never fall back to the full URL here, or the last shrink step
        // gains nothing and the mailto can still exceed the cap.
        'Source URL: ' + (fields.sourceUrl === undefined
          ? window.location.origin + window.location.pathname
          : fields.sourceUrl)
      ];
      if (truncated) {
        lines.push('', 'Note: the message above was shortened to fit the email link.');
      }
      return lines.join('\n');
    };

    if (investorForm) {
      investorForm.addEventListener('submit', function (event) {
        event.preventDefault();

        try {
          // A previous request's draft must never outlive its own submit:
          // clear the visible draft and the stored body before building
          // the new one, so a short request after a long one leaves no
          // stale text behind for the user to copy by mistake.
          lastRequestBody = '';
          if (fullDraftText) {
            fullDraftText.value = '';
            fullDraftText.hidden = true;
          }
          if (fullDraftLabel) {
            fullDraftLabel.hidden = true;
          }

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

          // The mailto gets a trimmed COPY. `fields` stays full: it feeds
          // the copy fallback, so the draft the user can copy is never
          // shortened, however long the message is.
          var mailFields = {
            fullName: fields.fullName,
            workEmail: fields.workEmail,
            companyName: fields.companyName,
            roleName: fields.roleName,
            demoMessage: fields.demoMessage,
            sourceUrl: fields.sourceUrl
          };

          var buildMailto = function (truncated) {
            var subject = 'Investor Demo Request - ' +
              (trimChars(mailFields.companyName, 60) || 'Interested Organization');
            return 'mailto:' + CONTACT_ADDRESS +
              '?subject=' + encodeURIComponent(subject) +
              '&body=' + encodeURIComponent(buildBody(mailFields, truncated));
          };

          // Non-Latin text grows up to nine times when percent-encoded, so cap
          // the encoded URL, not the character count. Only the mailto copy is
          // trimmed — the copy fallback always keeps the full text. The
          // free-text message goes first, then the optional fields and the
          // Source URL path (trimmed from the end, so the path goes before
          // the origin). Full name and work email are never trimmed: they
          // are required, and an email without them is worse than a long
          // link. Re-check after every cut, rather than hand the mail
          // client a URL it will silently cut off.
          var shrinkOrder = ['demoMessage', 'roleName', 'companyName', 'sourceUrl'];
          var shrinkMailto = function (truncated) {
            var m = buildMailto(truncated);
            for (var k = 0; k < shrinkOrder.length && m.length > MAX_MAILTO_LENGTH; k += 1) {
              var key = shrinkOrder[k];
              while (m.length > MAX_MAILTO_LENGTH && mailFields[key].length > 0) {
                mailFields[key] = trimChars(mailFields[key], Array.from(mailFields[key]).length - 20);
                m = buildMailto(truncated);
              }
            }
            return m;
          };

          var mailto = shrinkMailto(false);
          if (mailFields.demoMessage !== fields.demoMessage) {
            // The message was cut: say so in the email itself, and re-run
            // the shrink pass so the note is inside the 1900 cap too.
            mailto = shrinkMailto(true);
          }

          // The copy fallback is always the full, untrimmed draft.
          lastRequestBody = buildBody(fields);
          if (mailto.length > MAX_MAILTO_LENGTH) {
            // Even with the message and every trimmable field emptied, the
            // link still does not fit: do not launch an incomplete email.
            // Show the full draft instead and let the user send it directly.
            if (formStatus) {
              formStatus.textContent = 'Your message is too long to open as an email link. ' +
                'Your full request is below — copy it and write to ' + CONTACT_ADDRESS + ' directly.';
            }
            showFullDraft();
            if (fallbackBox) {
              fallbackBox.hidden = false;
            }
            return;
          }

          window.location.href = mailto;
          if (formStatus) {
            formStatus.textContent = 'Opening your email app with a prefilled investor request...';
          }
          if (fallbackBox) {
            fallbackBox.hidden = false;
          }
          if (mailFields.demoMessage !== fields.demoMessage) {
            showFullDraft();
          }
        } catch (error) {
          if (formStatus) {
            formStatus.textContent = 'Something went wrong building the email. Please write to ' +
              CONTACT_ADDRESS + ' directly.';
          }
          if (fields) {
            lastRequestBody = buildBody(fields);
            showFullDraft();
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
          // The draft stays manually selectable: show the full text on
          // the page so the user can select and copy it by hand.
          showFullDraft();
          return;
        }

        navigator.clipboard.writeText(text).then(function () {
          copyBodyBtn.textContent = 'Copied';
          window.setTimeout(function () {
            copyBodyBtn.textContent = 'Copy request text';
          }, 1400);
        }, function () {
          copyBodyBtn.textContent = 'Copy Failed';
          showFullDraft();
        });
      });
    }
  } catch (error) {
    // The "Email Directly" link next to the button still works.
  }
})();
