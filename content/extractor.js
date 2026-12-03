(() => {
    if (window.__captsrwExtractorLoaded) {
        return;
    }
    window.__captsrwExtractorLoaded = true;

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    function getState() {
        if (!window.__captsrwState) {
            window.__captsrwState = {
                running: false,
                done: false,
                stopped: false,
                stopRequested: false,
                count: 0,
                target: 100,
                statusText: 'Ready',
                error: '',
                result: null
            };
        }
        return window.__captsrwState;
    }

    function updateBadge(text, isDone = false) {
        let el = document.getElementById('captsrw-ext-badge');
        if (!el) {
            el = document.createElement('div');
            el.id = 'captsrw-ext-badge';
            el.style.cssText = [
                'position:fixed',
                'bottom:20px',
                'right:20px',
                'z-index:999999',
                'background:#0f172a',
                'color:#ffffff',
                'padding:12px 16px',
                'border-radius:10px',
                'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
                'font-size:13px',
                'font-weight:600',
                'box-shadow:0 10px 25px rgba(0,0,0,0.28)',
                'border:1px solid #334155',
                'display:flex',
                'align-items:center',
                'gap:10px',
                'max-width:340px'
            ].join(';');
            document.body.appendChild(el);
        }
        el.innerHTML = '';
        const dot = document.createElement('span');
        dot.style.cssText = `width:10px;height:10px;border-radius:50%;flex-shrink:0;background:${isDone ? '#22c55e' : '#3b82f6'}`;
        const msg = document.createElement('span');
        msg.textContent = text;
        el.appendChild(dot);
        el.appendChild(msg);
        if (isDone) {
            setTimeout(() => {
                if (el && el.parentNode) el.parentNode.removeChild(el);
            }, 5000);
        }
    }

    function collectBusinessMeta() {
        const meta = {
            business_name: '',
            address: '',
            photo: '',
            url: window.location.href
        };

        const titleEl = document.querySelector('h1.DUwDvf.lfPIob, h1.DUwDvf');
        if (titleEl && titleEl.textContent.trim()) {
            meta.business_name = titleEl.textContent.trim();
        } else {
            const reviewsTab = document.querySelector('button[role="tab"][aria-label^="Reviews for "]');
            if (reviewsTab) {
                meta.business_name = reviewsTab.getAttribute('aria-label').replace(/^Reviews for\s+/i, '').trim();
            } else if (document.title) {
                meta.business_name = document.title.replace(/\s*-\s*Google Maps.*$/i, '').trim();
            }
        }

        const addrEl = document.querySelector('button[data-item-id="address"] .Io6YTe, button[data-item-id="address"]');
        if (addrEl) {
            const rawAddr = addrEl.classList.contains('Io6YTe')
                ? addrEl.textContent
                : (addrEl.getAttribute('aria-label') || addrEl.textContent || '').replace(/^Address:\s*/i, '');
            meta.address = rawAddr.trim();
        }

        const photoEl = document.querySelector('button.aoRNLd img, div.RZ66Rb img[src*="googleusercontent.com"]');
        if (photoEl && photoEl.src) {
            meta.photo = photoEl.src;
        }

        return meta;
    }

    function findScrollableContainer() {
        const direct = document.querySelector('div.m6QErb.DxyBCb.kA9KIf.dS8AEf');
        if (direct && direct.scrollHeight > direct.clientHeight + 20) {
            return direct;
        }
        const firstCard = document.querySelector('div.jftiEf[data-review-id]');
        if (firstCard) {
            let parent = firstCard.parentElement;
            while (parent && parent !== document.body) {
                const style = window.getComputedStyle(parent);
                if (
                    parent.scrollHeight > parent.clientHeight + 20 &&
                    (style.overflowY === 'auto' || style.overflowY === 'scroll')
                ) {
                    return parent;
                }
                parent = parent.parentElement;
            }
        }
        return direct || null;
    }

    function expandMoreButtons() {
        const buttons = document.querySelectorAll(
            'div.jftiEf button.w8nwRe, div.jftiEf .MyEned button[aria-expanded="false"], div.jftiEf button[aria-label*="See more"]'
        );
        let clicked = 0;
        buttons.forEach((btn) => {
            if (btn.offsetParent !== null) {
                btn.click();
                clicked++;
            }
        });
        return clicked;
    }

    function extractVisibleReviews(metaUrl) {
        const cards = document.querySelectorAll('div.jftiEf[data-review-id]');
        const list = [];
        cards.forEach((card) => {
            const reviewId = card.getAttribute('data-review-id') || '';
            const nameEl = card.querySelector('.d4r55');
            const name = (nameEl ? nameEl.textContent : card.getAttribute('aria-label') || '').trim();
            if (!name) return;

            const avatarEl = card.querySelector('img.NBa7we');
            const avatar = avatarEl && avatarEl.src ? avatarEl.src : '';

            let rating = 5;
            const starsEl = card.querySelector('span.kvMYJc[role="img"], [role="img"][aria-label*="star"]');
            if (starsEl) {
                const aria = starsEl.getAttribute('aria-label') || '';
                const numMatch = aria.match(/(\d+(?:\.\d+)?)/);
                if (numMatch) {
                    rating = Math.max(1, Math.min(5, Math.round(parseFloat(numMatch[1]))));
                } else {
                    const filled = starsEl.querySelectorAll('.elGi1d').length;
                    if (filled >= 1 && filled <= 5) rating = filled;
                }
            }

            const dateEl = card.querySelector('.rsqaWe');
            const date = dateEl ? dateEl.textContent.trim() : '';

            const textEl = card.querySelector('.wiI7pd');
            const text = textEl ? textEl.textContent.trim() : '';

            const linkBtn = card.querySelector('button.al6Kxe[data-href], button.WEBjve[data-href]');
            const link = (linkBtn && linkBtn.getAttribute('data-href')) || metaUrl || window.location.href;

            list.push({
                id: reviewId,
                name,
                avatar,
                rating,
                text,
                date,
                link
            });
        });
        return list;
    }

    window.__captsrwStartExtract = async (maxReviews = 100) => {
        const state = getState();
        if (state.running) {
            return;
        }

        const target = Math.max(1, Math.min(500, parseInt(maxReviews, 10) || 100));
        Object.assign(state, {
            running: true,
            done: false,
            stopped: false,
            stopRequested: false,
            count: 0,
            target,
            statusText: 'Checking business details & Reviews tab…',
            error: '',
            result: null
        });

        try {
            if (
                /\/maps\/search\b/i.test(window.location.href) &&
                !document.querySelector('h1.DUwDvf')
            ) {
                throw new Error('You are on a Google Maps search list. Open a specific business page first.');
            }

            updateBadge('Captain Reviews: Preparing…');
            let meta = collectBusinessMeta();

            // Click Reviews tab if not already selected
            const reviewsTab = document.querySelector(
                'button[role="tab"][aria-label^="Reviews"], button[role="tab"][data-tab-index="1"]'
            );
            if (reviewsTab && reviewsTab.getAttribute('aria-selected') !== 'true') {
                reviewsTab.click();
                state.statusText = 'Opening Reviews tab…';
                updateBadge('Captain Reviews: Opening Reviews tab…');
                for (let i = 0; i < 20; i++) {
                    await sleep(300);
                    if (document.querySelectorAll('div.jftiEf[data-review-id]').length > 0) {
                        break;
                    }
                }
            }

            // Fill missing business name/address if started on Reviews tab
            const postMeta = collectBusinessMeta();
            if (!meta.business_name && postMeta.business_name) meta.business_name = postMeta.business_name;
            if (!meta.address && postMeta.address) meta.address = postMeta.address;
            if (!meta.photo && postMeta.photo) meta.photo = postMeta.photo;

            const container = findScrollableContainer();
            const cardsCheck = document.querySelectorAll('div.jftiEf[data-review-id]').length;
            if (!cardsCheck) {
                throw new Error('No reviews found on this page. Open a Google Maps business page with reviews first.');
            }

            const seen = new Map();
            let noChangeRounds = 0;
            let lastHeight = container ? container.scrollHeight : 0;

            for (let round = 0; round < 120; round++) {
                if (state.stopRequested) {
                    state.stopped = true;
                    break;
                }

                const clickedMore = expandMoreButtons();
                if (clickedMore > 0) {
                    await sleep(250);
                }

                const current = extractVisibleReviews(meta.url);
                let addedThisRound = 0;
                for (const r of current) {
                    const key = r.id || `${r.name}|${r.date}|${r.text.slice(0, 40)}`;
                    if (!seen.has(key)) {
                        addedThisRound++;
                    }
                    seen.set(key, {
                        name: r.name,
                        avatar: r.avatar,
                        rating: r.rating,
                        text: r.text,
                        date: r.date,
                        link: r.link
                    });
                }

                state.count = seen.size;
                state.statusText = `Auto-scrolling… Loaded ${seen.size} of ${target} reviews`;
                updateBadge(`Scrolling Google Reviews: ${seen.size} / ${target}`);

                if (seen.size >= target) {
                    break;
                }

                if (!container) {
                    break;
                }

                container.scrollTop = container.scrollHeight;
                container.dispatchEvent(new Event('scroll', { bubbles: true }));
                await sleep(950);

                const newHeight = container.scrollHeight;
                const newCount = document.querySelectorAll('div.jftiEf[data-review-id]').length;
                if (addedThisRound === 0 && newHeight <= lastHeight && newCount <= seen.size) {
                    noChangeRounds++;
                    if (noChangeRounds >= 3) {
                        break;
                    }
                } else {
                    noChangeRounds = 0;
                    lastHeight = newHeight;
                }
            }

            // Final expansion & capture pass
            if (expandMoreButtons() > 0) {
                await sleep(300);
                const finalPass = extractVisibleReviews(meta.url);
                for (const r of finalPass) {
                    const key = r.id || `${r.name}|${r.date}|${r.text.slice(0, 40)}`;
                    seen.set(key, {
                        name: r.name,
                        avatar: r.avatar,
                        rating: r.rating,
                        text: r.text,
                        date: r.date,
                        link: r.link
                    });
                }
            }

            const finalReviews = Array.from(seen.values()).slice(0, target);
            state.count = finalReviews.length;
            state.result = {
                business_name: meta.business_name || 'Google Business',
                address: meta.address || '',
                photo: meta.photo || '',
                url: meta.url,
                reviews: finalReviews
            };
            state.done = true;
            state.running = false;
            state.statusText = `Done! Extracted ${finalReviews.length} reviews.`;
            updateBadge(`Extracted ${finalReviews.length} reviews! Ready to import.`, true);
        } catch (err) {
            state.running = false;
            state.done = true;
            state.error = err && err.message ? err.message : 'Failed to extract reviews.';
            state.statusText = state.error;
            updateBadge(state.error, true);
        }
    };

    window.__captsrwStopExtract = () => {
        const state = getState();
        state.stopRequested = true;
    };

    window.__captsrwGetState = () => getState();
})();
