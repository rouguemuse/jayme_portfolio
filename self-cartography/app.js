document.addEventListener('DOMContentLoaded', () => {
    // --- STATE ---
    const state = {
        user: JSON.parse(localStorage.getItem('rogue_user')) || null,
        encryptionKey: null, // Memory only - never saved to disk
        currentView: 'landing',
        activeConstellation: null
    };

    // --- DOM ---
    const mainContent = document.getElementById('main-content');
    const mainNav = document.getElementById('main-nav');
    let navButtons = document.querySelectorAll('.nav-sticker');

    // --- LOCAL-FIRST FALLBACK LAYER ---
    // Intercepts API requests when running under file:// protocol or when API is missing
    const localFetch = async (url, options = {}) => {
        if (window.location.protocol !== 'file:') {
            try {
                const response = await window.fetch(url, options);
                if (response.status !== 404) {
                    return response;
                }
                console.warn("API route returned 404, falling back to Local Storage mock.");
            } catch (e) {
                console.warn("Server connection failed, falling back to Local Storage.", e);
            }
        }

        // Mock backend using localStorage
        const method = options.method || 'GET';
        const body = options.body ? JSON.parse(options.body) : null;
        const parsedUrl = new URL(url, 'http://localhost');
        const path = parsedUrl.pathname;
        const params = parsedUrl.searchParams;

        const getLocalStorageJSON = (key, defaultVal = []) => {
            const val = localStorage.getItem(key);
            return val ? JSON.parse(val) : defaultVal;
        };

        const setLocalStorageJSON = (key, val) => {
            localStorage.setItem(key, JSON.stringify(val));
        };

        // --- Mock signup ---
        if (path === '/api/signup' && method === 'POST') {
            const users = getLocalStorageJSON('local_users');
            const exists = users.find(u => u.username === body.username);
            if (exists) {
                return {
                    status: 409,
                    ok: false,
                    json: async () => ({ error: "Username already taken" })
                };
            }
            
            const newUser = {
                id: users.length + 1,
                username: body.username,
                is_adult: true,
                is_premium: true,
                entitlements: []
            };
            users.push({ ...newUser, password: body.password });
            setLocalStorageJSON('local_users', users);
            return {
                status: 201,
                ok: true,
                json: async () => ({ message: "User created", user: newUser })
            };
        }

        // --- Mock login ---
        if (path === '/api/login' && method === 'POST') {
            const users = getLocalStorageJSON('local_users');
            const found = users.find(u => u.username === body.username && u.password === body.password);
            if (found) {
                const userObj = { id: found.id, username: found.username, is_adult: true, is_premium: true, entitlements: [] };
                return {
                    status: 200,
                    ok: true,
                    json: async () => ({ message: "Login successful", user: userObj })
                };
            }
            return {
                status: 401,
                ok: false,
                json: async () => ({ error: "Invalid credentials" })
            };
        }

        // --- Mock entries ---
        if (path === '/api/entries') {
            const entries = getLocalStorageJSON('local_entries');
            if (method === 'GET') {
                const userId = params.get('user_id');
                const constellationId = params.get('constellation_id');
                let filtered = entries;
                if (constellationId) {
                    filtered = entries.filter(e => e.constellation_id == constellationId);
                } else {
                    filtered = entries.filter(e => e.user_id == userId && !e.constellation_id);
                }
                return {
                    status: 200,
                    ok: true,
                    json: async () => filtered
                };
            }
            if (method === 'POST') {
                const newEntry = {
                    id: entries.length + 1,
                    user_id: body.user_id,
                    title: body.title,
                    content: body.content,
                    visibility: body.visibility,
                    created_at: new Date().toISOString(),
                    constellation_id: body.constellation_id,
                    people: body.people || '',
                    places: body.places || '',
                    themes: body.themes || '',
                    era: body.era || '',
                    weather: body.weather || '',
                    metadata: body.metadata || {}
                };
                entries.push(newEntry);
                setLocalStorageJSON('local_entries', entries);
                return {
                    status: 201,
                    ok: true,
                    json: async () => ({ message: "Entry saved" })
                };
            }
        }

        // Mock Manuscripts
        if (path === '/api/manuscripts') {
            const manuscripts = getLocalStorageJSON('local_manuscripts');
            if (method === 'GET') {
                const userId = params.get('user_id');
                const filtered = manuscripts.filter(m => m.user_id == userId);
                return {
                    status: 200,
                    ok: true,
                    json: async () => filtered
                };
            }
            if (method === 'POST') {
                const newMS = {
                    id: manuscripts.length + 1,
                    user_id: body.user_id,
                    title: body.title,
                    outline: body.outline || [],
                    content: body.content || '',
                    created_at: new Date().toISOString()
                };
                manuscripts.push(newMS);
                setLocalStorageJSON('local_manuscripts', manuscripts);
                return {
                    status: 201,
                    ok: true,
                    json: async () => ({ message: "Manuscript saved" })
                };
            }
        }

        // Mock Artifacts
        if (path === '/api/artifacts') {
            const artifacts = getLocalStorageJSON('local_artifacts');
            if (method === 'GET') {
                const userId = params.get('user_id');
                const filtered = artifacts.filter(a => a.user_id == userId);
                return {
                    status: 200,
                    ok: true,
                    json: async () => filtered
                };
            }
            if (method === 'POST') {
                const newArt = {
                    id: artifacts.length + 1,
                    user_id: body.user_id,
                    name: body.name,
                    type: body.type,
                    file_path: body.file_path || '',
                    notes: body.notes || '',
                    created_at: new Date().toISOString()
                };
                artifacts.push(newArt);
                setLocalStorageJSON('local_artifacts', artifacts);
                return {
                    status: 201,
                    ok: true,
                    json: async () => ({ message: "Artifact saved" })
                };
            }
        }

        // Mock Attach Entry to Constellation
        if (path === '/api/entries/attach' && method === 'POST') {
            const entries = getLocalStorageJSON('local_entries');
            const found = entries.find(e => e.id == body.entry_id);
            if (found) {
                found.constellation_id = body.constellation_id;
                setLocalStorageJSON('local_entries', entries);
            }
            return {
                status: 200,
                ok: true,
                json: async () => ({ message: "Entry attached" })
            };
        }

        // Mock Theme Constellations
        if (path === '/api/theme_constellations') {
            const list = getLocalStorageJSON('local_theme_constellations');
            if (method === 'GET') {
                const userId = params.get('user_id');
                const filtered = list.filter(c => c.user_id == userId);
                return {
                    status: 200,
                    ok: true,
                    json: async () => filtered
                };
            }
            if (method === 'POST') {
                const newItem = {
                    id: list.length + 1,
                    user_id: body.user_id,
                    name: body.name,
                    created_at: new Date().toISOString()
                };
                list.push(newItem);
                setLocalStorageJSON('local_theme_constellations', list);
                return {
                    status: 201,
                    ok: true,
                    json: async () => ({ message: "Theme constellation created" })
                };
            }
        }

        // Mock Theme Constellation Entries
        if (path === '/api/theme_constellations/entries') {
            const mappings = getLocalStorageJSON('local_theme_constellation_entries');
            const entries = getLocalStorageJSON('local_entries');
            const cid = params.get('constellation_id');
            const entryIds = mappings.filter(m => m.constellation_id == cid).map(m => m.entry_id);
            const filteredEntries = entries.filter(e => entryIds.includes(e.id));
            return {
                status: 200,
                ok: true,
                json: async () => filteredEntries
            };
        }

        // Mock Attach Entry to Theme Constellation
        if (path === '/api/theme_constellations/attach' && method === 'POST') {
            const mappings = getLocalStorageJSON('local_theme_constellation_entries');
            const exists = mappings.find(m => m.constellation_id == body.constellation_id && m.entry_id == body.entry_id);
            if (!exists) {
                mappings.push({ constellation_id: body.constellation_id, entry_id: body.entry_id });
                setLocalStorageJSON('local_theme_constellation_entries', mappings);
            }
            return {
                status: 201,
                ok: true,
                json: async () => ({ message: "Attached successfully" })
            };
        }

        // --- Mock constellations ---
        if (path === '/api/constellations') {
            const groups = getLocalStorageJSON('local_constellations');
            if (method === 'GET') {
                return {
                    status: 200,
                    ok: true,
                    json: async () => groups
                };
            }
            if (method === 'POST') {
                const newGroup = {
                    id: groups.length + 1,
                    name: body.name,
                    invite_code: Math.random().toString(36).substring(2, 8),
                    role: 'admin',
                    created_at: new Date().toISOString()
                };
                groups.push(newGroup);
                setLocalStorageJSON('local_constellations', groups);
                return {
                    status: 201,
                    ok: true,
                    json: async () => ({ message: "Campfire created", constellation: newGroup })
                };
            }
        }

        // --- Mock join ---
        if (path === '/api/constellations/join' && method === 'POST') {
            const groups = getLocalStorageJSON('local_constellations');
            const found = groups.find(g => g.invite_code === body.invite_code);
            if (found) {
                return {
                    status: 200,
                    ok: true,
                    json: async () => ({ message: "Joined campfire", constellation: found })
                };
            }
            // Fallback for code
            const newMockGroup = {
                id: groups.length + 1,
                name: "Shared Road " + body.invite_code,
                invite_code: body.invite_code,
                role: 'member',
                created_at: new Date().toISOString()
            };
            groups.push(newMockGroup);
            setLocalStorageJSON('local_constellations', groups);
            return {
                status: 200,
                ok: true,
                json: async () => ({ message: "Joined campfire", constellation: newMockGroup })
            };
        }

        // --- Mock calibrations ---
        if (path === '/api/forensic/history' && method === 'GET') {
            const cals = getLocalStorageJSON('local_calibrations');
            const userId = params.get('user_id');
            const filtered = cals.filter(c => c.user_id == userId);
            return {
                status: 200,
                ok: true,
                json: async () => filtered
            };
        }

        if (path === '/api/forensic/calibrate' && method === 'POST') {
            const cals = getLocalStorageJSON('local_calibrations');
            const newCal = {
                id: cals.length + 1,
                user_id: body.user_id,
                type: body.type,
                score: body.score,
                data: JSON.stringify(body.data),
                created_at: new Date().toISOString()
            };
            cals.push(newCal);
            setLocalStorageJSON('local_calibrations', cals);
            return {
                status: 201,
                ok: true,
                json: async () => ({ message: "Calibration captured" })
            };
        }

        return {
            status: 404,
            ok: false,
            json: async () => ({ error: "Not found" })
        };
    };

    // --- CRYPTO (E2EE) ---
    const Crypto = {
        async deriveKey(password, salt = 'rogue_salt_static') {
            if (!window.crypto || !window.crypto.subtle) {
                console.warn("SubtleCrypto not available (non-secure context). Using fallback key derivation.");
                return password; // Return password directly as raw key string
            }
            const enc = new TextEncoder();
            const keyMaterial = await window.crypto.subtle.importKey(
                "raw", enc.encode(password), { name: "PBKDF2" }, false, ["deriveKey"]
            );
            return window.crypto.subtle.deriveKey(
                {
                    name: "PBKDF2", salt: enc.encode(salt),
                    iterations: 100000, hash: "SHA-256"
                },
                keyMaterial,
                { name: "AES-GCM", length: 256 },
                false,
                ["encrypt", "decrypt"]
            );
        },

        async encrypt(text, key) {
            if (!window.crypto || !window.crypto.subtle) {
                // Obfuscate using Base64 under file:// protocol
                return `FALLBACK_ENC:${btoa(unescape(encodeURIComponent(text)))}`;
            }
            const encoded = new TextEncoder().encode(text);
            const iv = window.crypto.getRandomValues(new Uint8Array(12));
            const encrypted = await window.crypto.subtle.encrypt(
                { name: "AES-GCM", iv: iv }, key, encoded
            );
            const ivStr = btoa(String.fromCharCode(...iv));
            const dataStr = btoa(String.fromCharCode(...new Uint8Array(encrypted)));
            return `ENC:${ivStr}:${dataStr}`;
        },

        async decrypt(encString, key) {
            if (encString.startsWith('FALLBACK_ENC:')) {
                const base64 = encString.split(':')[1];
                return decodeURIComponent(escape(atob(base64)));
            }
            if (!encString.startsWith('ENC:')) return encString;
            if (!window.crypto || !window.crypto.subtle) {
                return "[LOCKED] - Decryption Failed (SubtleCrypto unavailable)";
            }
            try {
                const parts = encString.split(':');
                const iv = new Uint8Array(atob(parts[1]).split("").map(c => c.charCodeAt(0)));
                const data = new Uint8Array(atob(parts[2]).split("").map(c => c.charCodeAt(0)));
                const decrypted = await window.crypto.subtle.decrypt(
                    { name: "AES-GCM", iv: iv }, key, data
                );
                return new TextDecoder().decode(decrypted);
            } catch (e) {
                return "[LOCKED] - Decryption Failed";
            }
        }
    };

    // --- INIT ---
    async function init() {
        const urlParams = new URLSearchParams(window.location.search);
        const regionParam = urlParams.get('region');
        const surveyParam = urlParams.get('survey');

        if (state.user) {
            if (state.user.username === 'Guest_Cartographer') {
                state.encryptionKey = await Crypto.deriveKey("guest_passphrase_secure");
                enableAppMode();
                if (regionParam) {
                    navigate('worksheet', { region: regionParam });
                } else {
                    navigate('desk');
                }
            } else {
                logout();
            }
        } else {
            if (surveyParam === 'true') {
                navigate('scan');
            } else if (regionParam) {
                navigate('worksheet', { region: regionParam });
            } else {
                navigate('landing');
            }
        }
    }

    // --- NAVIGATION ---
    function enableAppMode() {
        mainNav.style.display = 'flex';
        if (!document.getElementById('panic-btn')) {
            const panicBtn = document.createElement('button');
            panicBtn.id = 'panic-btn';
            panicBtn.textContent = 'Close Satchel';
            panicBtn.className = 'nav-sticker';
            panicBtn.title = "PANIC: Clear all local data instantly";
            panicBtn.addEventListener('click', panic);
            mainNav.appendChild(panicBtn);
        }
    }

    function panic() {
        localStorage.clear();
        state.user = null;
        state.encryptionKey = null;
        window.location.reload();
    }

    function navigate(viewName, params = {}) {
        state.currentView = viewName;

        if (params.clearContext) {
            state.activeConstellation = null;
        }

        navButtons = document.querySelectorAll('.nav-sticker');
        navButtons.forEach(btn => {
            if (btn.dataset.view === viewName && !state.activeConstellation) btn.classList.add('active');
            else btn.classList.remove('active');
        });

        if (viewName === 'landing') mainNav.style.display = 'none';
        else enableAppMode();

        renderView(viewName, params);
    }

    function renderView(viewName, params = {}) {
        mainContent.innerHTML = '';
        const template = document.getElementById(`view-${viewName}`);
        if (!template) return;

        const clone = template.content.cloneNode(true);
        mainContent.appendChild(clone);

        // Global Return to Desk button binding
        const returnBtns = mainContent.querySelectorAll('.return-to-desk');
        returnBtns.forEach(btn => {
            btn.onclick = (e) => {
                e.preventDefault();
                navigate('desk');
            };
        });

        if (viewName === 'landing') initAuthView();
        if (viewName === 'desk') initDeskView();
        if (viewName === 'scan') initScanView();
        if (viewName === 'journal') initJournalView();
        if (viewName === 'editor') initEditorView();
        if (viewName === 'constellations') initConstellationsView();
        if (viewName === 'map') initMapView();
        if (viewName === 'shared-journals') initSharedJournalsView();
        if (viewName === 'writing-studio') initWritingStudioView();
        if (viewName === 'publish') initPublishView();
        if (viewName === 'archive') initArchiveView();
        if (viewName === 'worksheet') initWorksheetView(params);
        if (viewName === 'settings') initSettingsView();
        if (viewName === 'marginalia') initMarginaliaView();
    }

    // --- AUTH VIEW ---
    async function enterAsGuest() {
        const guestUser = { id: 999, username: "Guest_Cartographer", is_adult: true, is_premium: true, entitlements: [] };
        state.user = guestUser;
        state.encryptionKey = await Crypto.deriveKey("guest_passphrase_secure");
        localStorage.setItem('rogue_user', JSON.stringify(guestUser));
        enableAppMode();
        navigate('desk');
    }

    function initAuthView() {
        const loginForm = document.getElementById('login-form');
        const signupForm = document.getElementById('signup-form');
        const linkToSignup = document.getElementById('go-to-signup');
        const linkToLogin = document.getElementById('go-to-login');
        const signupError = document.getElementById('signup-error');
        const loginError = document.getElementById('login-error');
        const startScanBtn = document.getElementById('start-scan-btn');
        const guestLoginBtn = document.getElementById('guest-login-btn');

        if (startScanBtn) {
            startScanBtn.addEventListener('click', () => navigate('scan'));
        }

        if (guestLoginBtn) {
            guestLoginBtn.addEventListener('click', enterAsGuest);
        }

        linkToSignup.addEventListener('click', () => {
            loginForm.style.display = 'none';
            signupForm.style.display = 'block';
        });

        linkToLogin.addEventListener('click', () => {
            signupForm.style.display = 'none';
            loginForm.style.display = 'block';
        });

        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(signupForm);
            const data = Object.fromEntries(fd.entries());

            try {
                const res = await localFetch('/api/signup', {
                    method: 'POST',
                    body: JSON.stringify(data)
                });
                const json = await res.json();

                if (res.status === 201) {
                    await loginUser(json.user, data.password);
                } else {
                    signupError.textContent = json.error || 'Registration Failed';
                }
            } catch (err) {
                signupError.textContent = "Server Connection Failed";
            }
        });

        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(loginForm);
            const data = Object.fromEntries(fd.entries());

            try {
                const res = await localFetch('/api/login', {
                    method: 'POST',
                    body: JSON.stringify(data)
                });
                const json = await res.json();

                if (res.status === 200) {
                    await loginUser(json.user, data.password);
                } else {
                    loginError.textContent = json.error || 'Login Failed';
                }
            } catch (err) {
                loginError.textContent = "Server Connection Failed";
            }
        });
    }

    async function loginUser(userObj, password) {
        state.user = userObj;
        state.encryptionKey = await Crypto.deriveKey(password);
        localStorage.setItem('rogue_user', JSON.stringify(userObj));
        enableAppMode();
        navigate('desk');
    }

    function logout() {
        state.user = null;
        state.encryptionKey = null;
        localStorage.removeItem('rogue_user');
        navigate('landing');
    }

    // --- SATCHEL FEED (JOURNAL) ---
    async function initJournalView() {
        const feed = document.getElementById('journal-feed');
        const newBtn = document.getElementById('new-entry-btn');
        
        const filterAll = document.getElementById('filter-all');
        const filterPrivate = document.getElementById('filter-private');
        const filterPublic = document.getElementById('filter-public');

        newBtn.addEventListener('click', () => navigate('editor'));

        let filterVal = 'all';

        const loadFeed = async () => {
            feed.innerHTML = '<div style="text-align:center; padding:20px; font-family: var(--font-typewriter);">Opening locks...</div>';
            let apiUrl = `/api/entries?user_id=${state.user.id}`;
            if (state.activeConstellation) {
                apiUrl += `&constellation_id=${state.activeConstellation.id}`;
            }

            try {
                const res = await localFetch(apiUrl);
                if (res.ok) {
                    let entries = await res.json();
                    if (filterVal === 'private') {
                        entries = entries.filter(e => e.visibility === 'private');
                    } else if (filterVal === 'public') {
                        entries = entries.filter(e => e.visibility === 'public');
                    }
                    renderEntries(entries, feed);
                } else {
                    feed.innerHTML = '<p style="text-align:center">No entries recorded in this ledger.</p>';
                }
            } catch (e) {
                feed.innerHTML = '<p style="text-align:center">Failed to access ledger records.</p>';
            }
        };

        const setActiveFilter = (btn, val) => {
            [filterAll, filterPrivate, filterPublic].forEach(el => el.classList.remove('active'));
            btn.classList.add('active');
            filterVal = val;
            loadFeed();
        };

        filterAll.onclick = () => setActiveFilter(filterAll, 'all');
        filterPrivate.onclick = () => setActiveFilter(filterPrivate, 'private');
        filterPublic.onclick = () => setActiveFilter(filterPublic, 'public');

        loadFeed();
    }

    async function renderEntries(entries, container) {
        container.innerHTML = '';
        if (entries.length === 0) {
            container.innerHTML = '<p style="text-align:center; margin-top: 50px; font-family: var(--font-handwritten); font-size: 1.5rem;">The pages in this section remain blank.</p>';
            return;
        }

        for (const entry of entries) {
            const card = document.createElement('div');
            card.className = 'entry-card';

            let content = entry.content;
            let title = entry.title || 'Untraced Path';
            let label = entry.visibility.toUpperCase();

            if (entry.visibility === 'private') {
                label = 'LOCKED SATCHEL';
                if (content.startsWith('ENC:') || content.startsWith('FALLBACK_ENC:')) {
                    content = await Crypto.decrypt(content, state.encryptionKey);
                }
            } else if (entry.visibility === 'public') {
                label = 'TRAIL MARKER';
            } else if (entry.visibility === 'burn') {
                label = 'LETTER TO THE FIRE';
            }

            let metaHtml = '';
            const metaFields = [];
            if (entry.people) metaFields.push(`People: ${entry.people}`);
            if (entry.places) metaFields.push(`Places: ${entry.places}`);
            if (entry.themes) metaFields.push(`Themes: ${entry.themes}`);
            if (entry.era) metaFields.push(`Era: ${entry.era}`);
            if (entry.weather) metaFields.push(`Weather: ${entry.weather}`);

            if (metaFields.length > 0) {
                metaHtml = `<div class="meta-badge-list" style="margin-top: 15px; border-top: 1px dashed rgba(0,0,0,0.05); padding-top: 10px;">
                    ${metaFields.map(f => `<span class="meta-badge">${f}</span>`).join('')}
                </div>`;
            }

            card.innerHTML = `
                <div class="entry-meta">
                    ${new Date(entry.created_at).toLocaleDateString()} // ${label}
                    ${entry.author_name ? ` // @${entry.author_name}` : ''}
                </div>
                <h3 style="font-family: var(--font-heading); font-size: 1.6rem; color: var(--color-primary); margin-bottom: 10px;">${title}</h3>
                <div class="entry-content ${entry.visibility === 'private' ? 'handwritten-content' : ''}">${content.replace(/\n/g, '<br>')}</div>
                ${metaHtml}
            `;
            container.appendChild(card);
        }
    }

    // --- SATCHEL WRITER (EDITOR) ---
    function initEditorView() {
        const titleInput = document.querySelector('.entry-title');
        const contentInput = document.querySelector('.raw-input');
        const saveBtn = document.querySelector('.save-btn');
        const cancelBtn = document.querySelector('.cancel-btn');
        const alertBanner = document.getElementById('safety-banner');

        // Cartographer's qualitative journaling prompts
        const prompts = [
            "What changed the landscape?",
            "What weather did you carry that wasn't yours?",
            "What road did you almost take?",
            "What landmark deserves a name?",
            "What did you mistake for north?",
            "What keeps appearing no matter where you travel?",
            "What belongs in the satchel before moving on?"
        ];
        const randIdx = Math.floor(Math.random() * prompts.length);
        const promptEl = document.getElementById('journal-question-prompt');
        if (promptEl) {
            promptEl.textContent = prompts[randIdx];
        }

        cancelBtn.onclick = () => navigate('journal');

        saveBtn.onclick = async () => {
            let content = contentInput.value.trim();
            const title = titleInput.value.trim();
            const vis = document.querySelector('input[name="visibility"]:checked').value;

            if (!content) return;

            if (vis === 'private') {
                try {
                    content = await Crypto.encrypt(content, state.encryptionKey);
                } catch (e) {
                    alert("Encryption failure. Entry blocked.");
                    return;
                }
            }

            const people = document.getElementById('entry-people').value.trim();
            const places = document.getElementById('entry-places').value.trim();
            const themes = document.getElementById('entry-themes').value.trim();
            const era = document.getElementById('entry-era').value.trim();
            const weather = document.getElementById('entry-weather').value.trim();

            try {
                const payload = {
                    user_id: state.user.id,
                    title,
                    content,
                    visibility: vis,
                    people,
                    places,
                    themes,
                    era,
                    weather
                };

                if (state.activeConstellation) {
                    payload.constellation_id = state.activeConstellation.id;
                }

                const res = await localFetch('/api/entries', {
                    method: 'POST',
                    body: JSON.stringify(payload)
                });
                const json = await res.json();

                if (res.status === 201) {
                    if (vis === 'burn') {
                        alert("The paper was cast into the embers. The ink has evaporated.");
                    }
                    navigate('journal');
                } else {
                    alertBanner.textContent = `⚠️ BLOCKED: ${json.error}`;
                    alertBanner.style.display = 'block';
                }
            } catch (err) {
                alert("Server Connection Failure.");
            }
        };
    }

    // --- CONSTELLATIONS (STAR CHARTS) ---
    async function initConstellationsView() {
        const listView = document.getElementById('constellations-list-view');
        const starChartView = document.getElementById('constellation-star-chart');
        const grid = document.getElementById('constellations-grid');
        const createBtn = document.getElementById('create-constellation-btn');
        const backBtn = document.getElementById('back-to-constellations-btn');

        listView.style.display = 'block';
        starChartView.style.display = 'none';

        createBtn.onclick = async () => {
            const name = prompt("Name your Constellation Cluster:");
            if (!name) return;
            try {
                const res = await localFetch('/api/theme_constellations', {
                    method: 'POST',
                    body: JSON.stringify({ user_id: state.user.id, name: name })
                });
                if (res.ok) initConstellationsView();
            } catch (e) { alert("Failed to build constellation."); }
        };

        backBtn.onclick = () => {
            listView.style.display = 'block';
            starChartView.style.display = 'none';
        };

        try {
            const res = await localFetch(`/api/theme_constellations?user_id=${state.user.id}`);
            if (res.ok) {
                const list = await res.json();
                renderThemeConstellations(list, grid);
            } else {
                grid.innerHTML = '<p>Error loading constellations.</p>';
            }
        } catch (e) {
            grid.innerHTML = '<p>Connection error.</p>';
        }
    }

    function renderThemeConstellations(list, container) {
        container.innerHTML = '';
        if (list.length === 0) {
            container.innerHTML = '<p style="text-align:center; width:100%; font-style:italic; padding:40px;">No constellations have been charted yet.</p>';
            return;
        }

        list.forEach(c => {
            const card = document.createElement('div');
            card.className = 'region-item';
            card.style.cursor = 'pointer';
            card.innerHTML = `
                <span class="region-num">Theme Cluster</span>
                <h4>${c.name}</h4>
                <p style="font-size:0.9rem; opacity:0.8; margin-top:5px;">Star map of connected reflections.</p>
                <small style="font-family: var(--font-typewriter); font-size: 0.75rem; color: var(--color-rose-dark); margin-top: 10px; display: block;">Charted: ${new Date(c.created_at).toLocaleDateString()}</small>
            `;
            card.onclick = () => {
                drawConstellationStarChart(c);
            };
            container.appendChild(card);
        });
    }

    async function drawConstellationStarChart(c) {
        const listView = document.getElementById('constellations-list-view');
        const starChartView = document.getElementById('constellation-star-chart');
        const chartTitle = document.getElementById('chart-title');
        const skyStars = document.getElementById('sky-stars');
        const starLines = document.getElementById('star-svg-lines');
        const attachBtn = document.getElementById('attach-moment-btn');
        const popup = document.getElementById('star-popup');

        listView.style.display = 'none';
        starChartView.style.display = 'block';
        chartTitle.textContent = c.name;
        skyStars.innerHTML = '';
        starLines.innerHTML = '';
        popup.style.display = 'none';

        const loadChart = async () => {
            skyStars.innerHTML = '';
            starLines.innerHTML = '';
            popup.style.display = 'none';

            try {
                const res = await localFetch(`/api/theme_constellations/entries?constellation_id=${c.id}`);
                const entries = await res.json();

                if (entries.length === 0) {
                    skyStars.innerHTML = '<p style="text-align:center; color: #8b949e; font-family: var(--font-handwritten); font-size: 1.5rem; padding-top: 150px;">This sky is empty. Attach a moment to light the first star.</p>';
                    return;
                }

                // Plot coordinates for entries
                const width = skyStars.clientWidth || 900;
                const height = 400;
                const stars = [];

                // Create a beautiful constellation path
                entries.forEach((e, idx) => {
                    // Predefined shape paths with slight variance so it looks organic
                    const t = idx / (entries.length || 1);
                    const x = 80 + t * (width - 160) + (Math.random() - 0.5) * 40;
                    const y = 80 + (Math.sin(t * Math.PI * 1.5) + 1.2) * (height - 180) + (Math.random() - 0.5) * 40;
                    stars.push({ ...e, x, y });
                });

                // Draw lines between sequential stars
                for (let i = 0; i < stars.length - 1; i++) {
                    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                    line.setAttribute('x1', stars[i].x);
                    line.setAttribute('y1', stars[i].y);
                    line.setAttribute('x2', stars[i+1].x);
                    line.setAttribute('y2', stars[i+1].y);
                    line.setAttribute('stroke', 'rgba(238, 223, 160, 0.4)');
                    line.setAttribute('stroke-width', '1.5');
                    line.setAttribute('stroke-dasharray', '3 3');
                    starLines.appendChild(line);
                }

                // Render Stars
                for (let i = 0; i < stars.length; i++) {
                    const star = stars[i];
                    const starEl = document.createElement('div');
                    starEl.className = 'star-node';
                    starEl.style.left = `${star.x}px`;
                    starEl.style.top = `${star.y}px`;

                    const labelEl = document.createElement('div');
                    labelEl.className = 'star-node-label';
                    labelEl.textContent = star.title || 'Untraced Moment';
                    starEl.appendChild(labelEl);

                    starEl.onclick = async () => {
                        let content = star.content;
                        if (star.visibility === 'private' && (content.startsWith('ENC:') || content.startsWith('FALLBACK_ENC:'))) {
                            content = await Crypto.decrypt(content, state.encryptionKey);
                        }
                        
                        popup.style.display = 'block';
                        document.getElementById('star-title').textContent = star.title || 'Untraced Moment';
                        document.getElementById('star-body').textContent = content.length > 200 ? content.substring(0, 180) + '...' : content;
                        document.getElementById('star-meta').textContent = `${new Date(star.created_at).toLocaleDateString()} // ${star.visibility.toUpperCase()}`;
                    };

                    skyStars.appendChild(starEl);
                }

            } catch (e) {
                skyStars.innerHTML = '<p style="text-align:center; color:#8b949e;">Failed to load constellation chart.</p>';
            }
        };

        // Modal for attaching entries
        attachBtn.onclick = async () => {
            const modal = document.getElementById('attach-moment-modal');
            const select = document.getElementById('attach-entry-select');
            const saveBtn = document.getElementById('save-attachment-btn');
            const closeBtn = document.getElementById('close-attachment-btn');

            select.innerHTML = '<option value="">Loading entries...</option>';
            modal.style.display = 'block';

            try {
                // Fetch all user entries
                const res = await localFetch(`/api/entries?user_id=${state.user.id}`);
                const allEntries = await res.json();
                
                // Fetch existing constellation entries
                const resConst = await localFetch(`/api/theme_constellations/entries?constellation_id=${c.id}`);
                const constEntries = await resConst.json();
                const existingIds = constEntries.map(e => e.id);

                // Filter out entries that are already attached
                const choices = allEntries.filter(e => !existingIds.includes(e.id));

                if (choices.length === 0) {
                    select.innerHTML = '<option value="">No other entries available</option>';
                } else {
                    select.innerHTML = choices.map(e => `<option value="${e.id}">${e.title || 'Untraced Path'} (${new Date(e.created_at).toLocaleDateString()})</option>`).join('');
                }
            } catch (e) {
                select.innerHTML = '<option value="">Error fetching entries</option>';
            }

            saveBtn.onclick = async () => {
                const eid = select.value;
                if (!eid) return;

                try {
                    const res = await localFetch('/api/theme_constellations/attach', {
                        method: 'POST',
                        body: JSON.stringify({ constellation_id: c.id, entry_id: eid })
                    });
                    if (res.ok) {
                        modal.style.display = 'none';
                        await loadChart();
                    } else {
                        alert("Error attaching moment.");
                    }
                } catch (e) { alert("Server connection failed."); }
            };

            closeBtn.onclick = () => modal.style.display = 'none';
        };

        await loadChart();
    }

    // --- LIVING MAP VIEW ---
    function initMapView() {
        const tabAtlas = document.getElementById('tab-atlas');
        const tabPersonal = document.getElementById('tab-personal');
        const atlasContent = document.getElementById('atlas-content');
        const personalContent = document.getElementById('personal-content');

        tabAtlas.onclick = () => {
            tabAtlas.classList.add('active');
            tabPersonal.classList.remove('active');
            atlasContent.style.display = 'block';
            personalContent.style.display = 'none';
        };

        tabPersonal.onclick = () => {
            tabPersonal.classList.add('active');
            tabAtlas.classList.remove('active');
            atlasContent.style.display = 'none';
            personalContent.style.display = 'block';
            drawPersonalMap();
        };

        const nodes = document.querySelectorAll('.map-node');
        nodes.forEach(node => {
            node.onclick = (e) => {
                e.preventDefault();
                const regionSlug = node.dataset.region;
                navigate('worksheet', { region: regionSlug });
            };
        });
    }

    async function drawPersonalMap() {
        const svg = document.getElementById('personal-map-svg');
        const nodesContainer = document.getElementById('personal-map-nodes');
        const feedContainer = document.getElementById('personal-map-feed');
        const filterIndicator = document.getElementById('personal-map-filter-indicator');
        const filterNodeName = document.getElementById('filter-node-name');
        const clearFilterBtn = document.getElementById('clear-map-filter');

        nodesContainer.innerHTML = '';
        svg.innerHTML = '';
        feedContainer.innerHTML = '';
        filterIndicator.style.display = 'none';

        if (!state.user) {
            nodesContainer.innerHTML = '<p style="text-align:center; padding-top:100px; font-family: var(--font-handwritten); font-size: 1.5rem;">Registry coordinates locked.</p>';
            return;
        }

        try {
            const res = await localFetch(`/api/entries?user_id=${state.user.id}`);
            if (!res.ok) return;
            const entries = await res.json();

            if (entries.length === 0) {
                nodesContainer.innerHTML = '<p style="text-align:center; padding-top:100px; font-family: var(--font-handwritten); font-size: 1.5rem;">The landscape is empty. Commit your first entry to sketch the map.</p>';
                return;
            }

            const width = nodesContainer.clientWidth || 850;
            const height = 520;
            const centerX = width / 2;
            const centerY = height / 2;

            // Compile keyword nodes
            const keywords = {
                people: new Set(),
                places: new Set(),
                themes: new Set(),
                era: new Set(),
                weather: new Set()
            };

            const nodeConnections = {};

            entries.forEach(e => {
                const parseTags = (str) => str ? str.split(',').map(s => s.trim()).filter(Boolean) : [];
                const peoples = parseTags(e.people);
                const placess = parseTags(e.places);
                const themess = parseTags(e.themes);
                const eras = parseTags(e.era);
                const weathers = parseTags(e.weather);

                const allTags = [...peoples, ...placess, ...themess, ...eras, ...weathers];

                peoples.forEach(p => keywords.people.add(p));
                placess.forEach(p => keywords.places.add(p));
                themess.forEach(t => keywords.themes.add(t));
                eras.forEach(er => keywords.era.add(er));
                weathers.forEach(w => keywords.weather.add(w));

                allTags.forEach(tag => {
                    if (!nodeConnections[tag]) nodeConnections[tag] = [];
                    nodeConnections[tag].push(e.id);
                });
            });

            // Flatten keywords list
            const allKeywords = [];
            Object.keys(keywords).forEach(cat => {
                keywords[cat].forEach(tag => {
                    allKeywords.push({ tag, cat });
                });
            });

            // Layout coordinates
            const drawnNodes = [];
            
            // 1. Center node is SELF
            drawnNodes.push({ id: 'self', label: 'SELF', x: centerX, y: centerY, type: 'center', icon: '🧭' });

            // 2. Place category landmarks around the center in a circle
            const numKeywords = allKeywords.length;
            const kwRadius = 135;
            allKeywords.forEach((kw, index) => {
                const angle = (Math.PI * 2 * index) / (numKeywords || 1);
                const x = centerX + kwRadius * Math.cos(angle);
                const y = centerY + kwRadius * Math.sin(angle);
                
                // Map category to a physical landmark icon
                let icon = '🌲'; // Pine Forest default
                if (kw.cat === 'places') {
                    icon = '🏔️'; // Mountain Range obstacles
                } else if (kw.cat === 'people') {
                    icon = '🌊'; // Rivers relationships
                } else if (kw.cat === 'weather') {
                    icon = '⛈️'; // Storm systems emotional periods
                } else if (kw.cat === 'era') {
                    icon = '🪧'; // Crossroads / Era signposts
                } else if (kw.cat === 'themes') {
                    const tagLower = kw.tag.toLowerCase();
                    if (tagLower.includes('border') || tagLower.includes('bound') || tagLower.includes('gate')) {
                        icon = '🚧'; // Coastlines / borders
                    } else if (tagLower.includes('loss') || tagLower.includes('burn') || tagLower.includes('grief')) {
                        icon = '🏚️'; // Ruins / dead forests
                    } else if (tagLower.includes('mentor') || tagLower.includes('guide') || tagLower.includes('growth')) {
                        icon = '🚨'; // Lighthouses
                    }
                }

                drawnNodes.push({ id: `tag-${kw.tag}`, label: kw.tag, x, y, type: 'tag', category: kw.cat, icon });
            });

            // 3. Place entries as Campfire nodes in a wider circle
            const numEntries = entries.length;
            const entryRadius = 220;
            entries.forEach((e, index) => {
                const angle = (Math.PI * 2 * index) / (numEntries || 1) + Math.PI / 6;
                const x = centerX + entryRadius * Math.cos(angle);
                const y = centerY + entryRadius * Math.sin(angle);
                drawnNodes.push({ id: `entry-${e.id}`, label: e.title || 'Untraced Moment', x, y, type: 'entry', entry: e, icon: '🔥' });
            });

            // Draw connection lines in SVG
            drawnNodes.forEach(n => {
                if (n.type === 'tag') {
                    // Connect tag to Self (solid line)
                    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                    line.setAttribute('x1', centerX);
                    line.setAttribute('y1', centerY);
                    line.setAttribute('x2', n.x);
                    line.setAttribute('y2', n.y);
                    line.setAttribute('stroke', 'rgba(46, 74, 74, 0.2)');
                    line.setAttribute('stroke-width', '1.5');
                    svg.appendChild(line);

                    // Connect tag to entries (dashed roads)
                    const connectedEntryIds = nodeConnections[n.label] || [];
                    connectedEntryIds.forEach(eid => {
                        const entryNode = drawnNodes.find(en => en.id === `entry-${eid}`);
                        if (entryNode) {
                            const entryLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                            entryLine.setAttribute('x1', n.x);
                            entryLine.setAttribute('y1', n.y);
                            entryLine.setAttribute('x2', entryNode.x);
                            entryLine.setAttribute('y2', entryNode.y);
                            entryLine.setAttribute('stroke', 'rgba(143, 62, 62, 0.35)');
                            entryLine.setAttribute('stroke-width', '1.2');
                            entryLine.setAttribute('stroke-dasharray', '3 3');
                            entryLine.dataset.tag = n.label;
                            entryLine.dataset.entry = eid;
                            svg.appendChild(entryLine);
                        }
                    });
                }
            });

            // Render Nodes as HTML divs
            drawnNodes.forEach(n => {
                const el = document.createElement('div');
                el.className = 'landmark-pin';
                if (n.type === 'entry') el.classList.add('node-entry');
                
                el.style.left = `${n.x}px`;
                el.style.top = `${n.y}px`;
                
                el.innerHTML = `
                    <div class="landmark-icon">${n.icon}</div>
                    <div class="landmark-label">${n.label}</div>
                `;
                
                el.onclick = () => {
                    document.querySelectorAll('.landmark-pin').forEach(nodeEl => nodeEl.classList.remove('active'));
                    el.classList.add('active');

                    const lines = svg.querySelectorAll('line');
                    lines.forEach(l => {
                        l.setAttribute('stroke-width', '1');
                        l.style.opacity = '0.15';
                    });

                    if (n.type === 'tag') {
                        lines.forEach(l => {
                            if (l.dataset.tag === n.label) {
                                l.setAttribute('stroke-width', '2.5');
                                l.style.opacity = '1';
                            }
                        });
                        
                        filterIndicator.style.display = 'block';
                        filterNodeName.textContent = n.label;
                        const filtered = entries.filter(e => {
                            const parseTags = (str) => str ? str.split(',').map(s => s.trim()) : [];
                            const allTags = [...parseTags(e.people), ...parseTags(e.places), ...parseTags(e.themes), ...parseTags(e.era), ...parseTags(e.weather)];
                            return allTags.includes(n.label);
                        });
                        renderEntries(filtered, feedContainer);
                    } else if (n.type === 'entry') {
                        lines.forEach(l => {
                            if (l.dataset.entry == n.entry.id) {
                                l.setAttribute('stroke-width', '2.5');
                                l.style.opacity = '1';
                            }
                        });
                        
                        filterIndicator.style.display = 'block';
                        filterNodeName.textContent = n.label;
                        renderEntries([n.entry], feedContainer);
                    } else {
                        resetMapFilters();
                    }
                };

                nodesContainer.appendChild(el);
            });

            const resetMapFilters = () => {
                document.querySelectorAll('.landmark-pin').forEach(nodeEl => nodeEl.classList.remove('active'));
                const lines = svg.querySelectorAll('line');
                lines.forEach(l => {
                    l.setAttribute('stroke-width', '1.5');
                    l.style.opacity = '1';
                });
                filterIndicator.style.display = 'none';
                renderEntries(entries, feedContainer);
            };

            clearFilterBtn.onclick = resetMapFilters;
            renderEntries(entries, feedContainer);

        } catch (e) {
            console.error(e);
            nodesContainer.innerHTML = '<p style="text-align:center; padding-top:100px;">Expedition database connection failed.</p>';
        }
    }

    // --- DYNAMIC WORKSHEET ENGINE ---
    function initWorksheetView(params) {
        const container = document.getElementById('ws-content');
        const backBtn = document.querySelector('.back-to-path');
        backBtn.onclick = () => navigate('path');

        const regionSlug = params.region || 'the-weather-key';
        const region = window.REGIONS.find(r => r.slug === regionSlug) || window.REGIONS[0];

        let symbolSvg = '';
        if (region.symbol === 'weather-vane') {
            symbolSvg = `<svg viewBox="0 0 24 24" width="30" height="30" stroke="currentColor" fill="none" stroke-width="2"><path d="M12 2v20M12 4l-4 4M12 4l4 4M4 12h16M20 12l-4-4M20 12l-4 4"/></svg>`;
        } else if (region.symbol === 'layered-maps') {
            symbolSvg = `<svg viewBox="0 0 24 24" width="30" height="30" stroke="currentColor" fill="none" stroke-width="2"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6zM9 3v15M15 6v15"/></svg>`;
        } else if (region.symbol === 'gate-key') {
            symbolSvg = `<svg viewBox="0 0 24 24" width="30" height="30" stroke="currentColor" fill="none" stroke-width="2"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M11 12l9-9M17 3l3 3M14 6l3 3"/></svg>`;
        } else if (region.symbol === 'cracked-mirror') {
            symbolSvg = `<svg viewBox="0 0 24 24" width="30" height="30" stroke="currentColor" fill="none" stroke-width="2"><path d="M12 2a8 8 0 0 0-8 8c0 4 3 7 7 8v4h2v-4c4-1 7-4 7-8a8 8 0 0 0-8-8zM8 10l8 4M16 8l-8 4"/></svg>`;
        } else if (region.symbol === 'compass-rose') {
            symbolSvg = `<svg viewBox="0 0 24 24" width="30" height="30" stroke="currentColor" fill="none" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2v20M2 12h20M16.24 7.76l-8.48 8.48M7.76 7.76l8.48 8.48"/></svg>`;
        } else {
            symbolSvg = `<svg viewBox="0 0 24 24" width="30" height="30" stroke="currentColor" fill="none" stroke-width="2"><path d="M12 2v20M2 12h20"/></svg>`;
        }

        let html = `
            <div class="worksheet-header" style="border-bottom: 2px solid var(--color-ink); padding-bottom: 1.5rem; margin-bottom: 2rem; display: flex; justify-content: space-between; align-items: flex-end;">
                <div>
                    <span class="region-num">Region ${region.number} // Worksheet</span>
                    <h2 style="font-family: var(--font-heading); font-size: 2.2rem; color: var(--color-primary); border-bottom: none; padding-bottom: 0; margin-bottom: 0;">${region.title}</h2>
                    <p style="font-family: var(--font-heading); font-size: 1.2rem; font-style: italic; color: var(--color-secondary); margin-top: 0.3rem;">${region.subtitle}</p>
                </div>
                <div class="symbol-box" style="color: var(--color-rose-dark); opacity: 0.8;">
                    ${symbolSvg}
                </div>
            </div>

            <div class="sample-scene">
                <p>“${region.allegoricalScene}”</p>
            </div>

            <div class="sample-margin">
                <p>Margin Note: ${region.cartographersMargin}</p>
            </div>

            <div class="legend-box" style="background: var(--color-paper); border: 1px solid var(--color-border); padding: 1.5rem; margin-bottom: 2rem;">
                <h4 style="font-family: var(--font-heading); font-size: 1.1rem; text-transform: uppercase; color: var(--color-secondary); margin-bottom: 0.8rem; letter-spacing: 1px;">The Legend: Distinctions</h4>
                <div style="font-size: 0.95rem; line-height: 1.6; color: var(--color-ink-soft); white-space: pre-line;">${region.legend}</div>
            </div>

            <form id="region-form" style="margin-top: 3rem;">
                <h4 style="font-family: var(--font-heading); font-size: 1.3rem; margin-bottom: 1.5rem; color: var(--color-primary); border-bottom: 1px dashed var(--color-border); padding-bottom: 0.3rem;">The Map: Writing Assignment</h4>
        `;

        region.exercises.forEach(ex => {
            html += `<div class="form-group" style="margin-bottom: 2rem;">
                <label style="font-family: var(--font-heading); font-size: 1.1rem; color: var(--color-secondary); margin-bottom: 0.5rem; display: block;">${ex.question}</label>`;
            
            if (ex.type === 'select') {
                html += `<select id="${ex.id}" class="form-input" style="background: white;">`;
                ex.options.forEach(opt => {
                    html += `<option value="${opt}">${opt}</option>`;
                });
                html += `</select>`;
            } else {
                html += `<textarea id="${ex.id}" class="raw-input handwritten-content" style="min-height: 120px;" placeholder="${ex.placeholder || ''}"></textarea>`;
            }
            html += `</div>`;
        });

        html += `
                <div class="field-assignment" style="margin-top: 3rem; background: rgba(0,0,0,0.02); padding: 1.5rem; border: 1px dashed var(--color-border);">
                    <h5 style="font-family: var(--font-heading); font-size: 1.1rem; color: var(--color-secondary); margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 1px;">Field Assignment</h5>
                    <p style="font-size: 1rem; color: var(--color-ink-soft);">${region.fieldAssignment}</p>
                </div>

                <div style="text-align: center; margin-top: 3rem;">
                    <span class="stamp stamp--warning" style="display: block; width: fit-content; margin: 0 auto 1.5rem;">${region.trailMarker}</span>
                    <button type="button" class="paper-btn save-ws-btn" style="padding: 0.8rem 2.5rem; font-size: 1.1rem;">Commit to Map Ledger</button>
                </div>
            </form>
            
            <div class="medical-disclaimer" style="margin-top: 4rem;">
                <strong>Reflective Atlas Use Only</strong>
                ${region.safetyNotes}
            </div>
        `;

        container.innerHTML = html;

        const commitBtn = container.querySelector('.save-ws-btn');
        commitBtn.onclick = async () => {
            const data = {};
            container.querySelectorAll('textarea, select').forEach(el => {
                data[el.id] = el.value.trim();
            });

            const totalLength = Object.values(data).join('').length;
            let descriptiveMapName = "Faint Map: border lines unresolved.";
            if (totalLength > 100) {
                descriptiveMapName = `Completed Region ${region.number} map draft.`;
            }

            try {
                const res = await localFetch('/api/forensic/calibrate', {
                    method: 'POST',
                    body: JSON.stringify({
                        user_id: state.user ? state.user.id : 1, // Fallback to user_id 1 if previewing without login
                        type: `region_${region.number}`,
                        score: 100,
                        data: {
                            region: region.title,
                            descriptiveLabel: descriptiveMapName,
                            answers: data
                        }
                    })
                });

                if (res.ok) {
                    alert(`Region ${region.number} map committed to the Map Room archive.`);
                    navigate('path');
                } else {
                    alert("Failure archiving worksheet data.");
                }
            } catch (e) {
                alert("Server connection failed.");
            }
        };
    }

    // --- BASLINE SURVEY (THE FIRST EXPEDITION) ---
    function initScanView() {
        const questions = [
            {
                q: "You come to a fork in the road. One sign reads 'The way everyone expected,' the other says 'The one you've never admitted wanting.' Which path feels more familiar?",
                choices: [
                    { text: "I always take the first.", score: 10, label: "Walks expectations" },
                    { text: "I always take the second.", score: 2, label: "Walks unadmitted desires" },
                    { text: "I stand here for years.", score: 8, label: "Stands frozen at crossroads" },
                    { text: "I don't know anymore.", score: 6, label: "Lost road identities" }
                ],
                p: "The Maps They Gave You"
            },
            {
                q: "A heavy storm is blowing in from the neighboring valley, but your own fields are currently dry. What is your impulse?",
                choices: [
                    { text: "I run to cover their crops, burning my own supplies.", score: 10, label: "Drains oil for others" },
                    { text: "I close my gate and watch with heavy guilt.", score: 5, label: "Guarded gates, heavy guilt" },
                    { text: "I open my gate and let the storm flood both our fields.", score: 8, label: "Leaking borders, easily flooded" },
                    { text: "I observe the storm, noting where it belongs.", score: 1, label: "Preserves oil, names foreign weather" }
                ],
                p: "Borders, Gates, and Bridges"
            },
            {
                q: "You look into a mirror, but the glass is old and warped. It shows you looking smaller, weaker, or covered in dust. How do you respond?",
                choices: [
                    { text: "I believe the glass and write it down as fact.", score: 10, label: "Believes bent mirrors" },
                    { text: "I smash the mirror in anger.", score: 7, label: "Fears self-reflection" },
                    { text: "I look at my hands to check if the dust is real.", score: 2, label: "Nails facts over reflections" },
                    { text: "I look for another mirror to verify.", score: 5, label: "Dependent on external mirrors" }
                ],
                p: "The House of Bent Mirrors"
            },
            {
                q: "Your boots have been walking north, but your compass needle is pointing steadily southwest. What do you do?",
                choices: [
                    { text: "I keep walking north; the boots are already moving.", score: 10, label: "Autopilot walking, ignores compass" },
                    { text: "I adjust my direction, even if the terrain is thick brush.", score: 2, label: "Aligns boots with values compass" },
                    { text: "I throw the compass away; it must be broken.", score: 8, label: "Discards values compass" },
                    { text: "I wait for the needle to point where I'm walking.", score: 6, label: "Wishes values followed habits" }
                ],
                p: "The Compass That Points Home"
            },
            {
                q: "A stranger arrives at your campfire, carrying no wood or water, but demanding a place by the hearth. How do you welcome them?",
                choices: [
                    { text: "I give them my only blanket and sleep in the cold.", score: 10, label: "Spends finite supplies on strangers" },
                    { text: "I point them to the forest to gather wood first.", score: 2, label: "Demands contribution to campfire" },
                    { text: "I let them sit but hide my ledger.", score: 5, label: "Silent sharing with boundaries" },
                    { text: "I put out the fire so neither of us has warmth.", score: 8, label: "Puts out fire to avoid boundary friction" }
                ],
                p: "The Roads We Share"
            },
            {
                q: "You discover an empty, ruined village on your map. A part of your history you had to abandon. How do you mark it?",
                choices: [
                    { text: "I draw a circle around it and label it 'Lessons Learned.'", score: 8, label: "Forces lessons onto missing things" },
                    { text: "I scratch it off the map completely.", score: 10, label: "Erases abandoned trails" },
                    { text: "I write its name and leave the drawing empty.", score: 2, label: "Names ruins without forcing gifts" },
                    { text: "I try to rebuild the walls in my mind.", score: 6, label: "Rebuilds abandoned identities" }
                ],
                p: "The Country of Missing Things"
            },
            {
                q: "A wolf howls in the distance. There is no wolf in your valley, but your chest feels like the ice is breaking. What is your action?",
                choices: [
                    { text: "I build a wall and light three torches in panic.", score: 10, label: "Autopilot alarms, building walls" },
                    { text: "I tell my chest: 'The wolf is in another country.'", score: 2, label: "Speaks truth to historical alarms" },
                    { text: "I run into the dark to hunt the sound.", score: 7, label: "Chases alarms into danger" },
                    { text: "I freeze and wait for the bite.", score: 8, label: "Freezes in alarm-state" }
                ],
                p: "The Roads the Body Remembers"
            },
            {
                q: "Conflict thunder begins over the crossroads. A loud disagreement with someone you share a trail with. Where do you hide?",
                choices: [
                    { text: "I set fire to the bridge and walk away forever.", score: 10, label: "Burns bridges at first thunder" },
                    { text: "I hide in the ditch and agree to whatever they say.", score: 8, label: "Hides in ditch, surrenders compass" },
                    { text: "I stand in the rain and state my coordinates clearly.", score: 2, label: "Stands ground, voicing true coordinates" },
                    { text: "I throw stones from behind the trees.", score: 7, label: "Throws stones from tree cover" }
                ],
                p: "Crossing the Loud Country"
            },
            {
                q: "Your lantern is down to its last drops of oil, but another traveler asks you to light their way home. What do you decide?",
                choices: [
                    { text: "I pour my remaining oil into their lamp.", score: 10, label: "Drains oil reserves for others" },
                    { text: "I walk beside them, sharing the single flame.", score: 2, label: "Shares light while preserving oil" },
                    { text: "I blow out the light so they won't see I have oil.", score: 6, label: "Hides lantern reserves in shame" },
                    { text: "I refuse and walk faster into the dark.", score: 5, label: "Refuses, hoarding empty oil" }
                ],
                p: "The Lantern Oil Ledger"
            },
            {
                q: "The path ahead disappears into tall, unmapped grass. The next country of your life has no markings. What is your footprint?",
                choices: [
                    { text: "I turn back to the roads I've already walked twice.", score: 10, label: "Circles back to old worn roads" },
                    { text: "I take one step forward, look down, and draw a dot.", score: 2, label: "Draws the new step forward" },
                    { text: "I sit down and wait for a map to arrive.", score: 8, label: "Stalls action waiting for maps" },
                    { text: "I run blindly into the brush.", score: 6, label: "Runs blindly into unmapped country" }
                ],
                p: "The Road Marked Through"
            }
        ];

        let currentQ = 0;
        const answers = [];
        const stampedLabels = [];

        const intro = document.getElementById('scan-intro');
        const proc = document.getElementById('scan-proc');
        const results = document.getElementById('scan-results');
        const beginBtn = document.getElementById('begin-scan-proc');
        const qText = document.getElementById('q-text');
        const qNum = document.getElementById('q-num');
        const choicesBox = document.getElementById('expedition-choices-box');

        beginBtn.onclick = () => {
            intro.style.display = 'none';
            proc.style.display = 'block';
            showQuestion();
        };

        function showQuestion() {
            qText.textContent = questions[currentQ].q;
            qNum.textContent = currentQ + 1;
            choicesBox.innerHTML = '';

            questions[currentQ].choices.forEach(choice => {
                const btn = document.createElement('button');
                btn.className = 'expedition-choice-btn';
                btn.textContent = choice.text;
                btn.onclick = () => {
                    answers.push(choice.score);
                    stampedLabels.push(choice.label);
                    currentQ++;
                    if (currentQ < questions.length) {
                        showQuestion();
                    } else {
                        renderResults();
                    }
                };
                choicesBox.appendChild(btn);
            });
        }

        async function renderResults() {
            proc.style.display = 'none';
            results.style.display = 'block';

            const totalFriction = answers.reduce((a, b) => a + b, 0);
            const avgFriction = totalFriction / questions.length;
            
            let mapSnap = "Spring Map: two borders restored, one road closed, compass aligned.";
            if (avgFriction > 6.5) {
                mapSnap = "Winter Map: borders crossed/leaking, lantern nearly empty, compass frequently overruled.";
            } else if (avgFriction < 3.5) {
                mapSnap = "Summer Map: borders drawn, lantern well-supplied, compass home-aligned.";
            }

            document.getElementById('ics-score').textContent = mapSnap;

            const canvas = document.getElementById('radarChart');
            drawRadarChart(canvas, questions.map(q => q.p), answers);

            let maxFriction = 0;
            let primaryIndex = 0;
            answers.forEach((val, i) => {
                if (val > maxFriction) {
                    maxFriction = val;
                    primaryIndex = i;
                }
            });

            const primaryPillar = questions[primaryIndex].p;
            document.getElementById('rec-pillar').textContent = primaryPillar;

            const summaries = {
                'The Maps They Gave You': "You are following maps written in someone else's handwriting. Your survival patterns are running on autopilot.",
                'Borders, Gates, and Bridges': "Severe border leakage. Your gates are open to unlimited access, and you feel obligated to maintain bridges that burn you.",
                'The House of Bent Mirrors': "Your observational lenses are cracked. You are renaming the landscape after one bad mirror reflection.",
                'The Compass That Points Home': "Boot misalignment. Your daily coordinates do not match the values you claimed as North.",
                'The Roads We Share': "Your hearth has become a public trail. Travelers are taking shelter without carrying supplies.",
                'The Country of Missing Things': "Unnamed losses are creating ghosts in your coordinates. You must map the empty ruins without forcing a lesson.",
                'The Roads the Body Remembers': "Historical alarm bells are bypassing your compass. Your body remembers old dangers and calls them familiar.",
                'Crossing the Loud Country': "Conflict reactions are blocking repair. You are hiding in the ditch or surrendering your compass.",
                'The Lantern Oil Ledger': "Your lantern level is dangerously low. You are lighting torches for travelers with empty vials.",
                'The Road Marked Through': "The next country is unmapped. Introspection has stalled action. You need a physical footprint."
            };

            document.getElementById('rec-text').textContent = summaries[primaryPillar];
            
            const stampObservations = stampedLabels.slice(0, 3).join(' // ');
            document.getElementById('report-summary').textContent = `Expedition report: High resistance detected in the ${primaryPillar} zone. Stamped: "${stampObservations}". The coordinates indicate a transition state (${totalFriction} total friction units).`;

            if (state.user) {
                await localFetch('/api/forensic/calibrate', {
                    method: 'POST',
                    body: JSON.stringify({
                        user_id: state.user.id,
                        type: 'baseline_scan',
                        score: 100 - totalFriction,
                        data: {
                            descriptiveLabel: mapSnap,
                            questions: questions.map(q => q.p),
                            answers,
                            stampedLabels
                        }
                    })
                });
            }

            document.getElementById('claim-path-btn').onclick = () => {
                if (!state.user) {
                    document.querySelector('.auth-section').scrollIntoView({ behavior: 'smooth' });
                    alert("Initiate registry to claim these coordinates and enter the Desk.");
                } else {
                    navigate('desk');
                }
            };
        }
    }

    function drawRadarChart(canvas, labels, values) {
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;
        const centerX = width / 2;
        const centerY = height / 2;
        const radius = Math.min(centerX, centerY) * 0.7;
        const numAxes = labels.length;

        ctx.clearRect(0, 0, width, height);

        ctx.strokeStyle = 'rgba(46, 74, 74, 0.15)';
        ctx.lineWidth = 1;
        for (let j = 1; j <= 5; j++) {
            ctx.beginPath();
            ctx.arc(centerX, centerY, (radius / 5) * j, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.strokeStyle = 'rgba(46, 74, 74, 0.2)';
        ctx.beginPath();
        for (let i = 0; i < numAxes; i++) {
            const angle = (Math.PI * 2 * i) / numAxes - Math.PI / 2;
            const x = centerX + radius * Math.cos(angle);
            const y = centerY + radius * Math.sin(angle);
            ctx.moveTo(centerX, centerY);
            ctx.lineTo(x, y);

            ctx.fillStyle = 'rgba(31, 38, 48, 0.8)';
            ctx.font = '9px IM Fell English';
            const labelX = centerX + (radius + 20) * Math.cos(angle);
            const labelY = centerY + (radius + 15) * Math.sin(angle);
            ctx.textAlign = 'center';
            
            const cleanLabel = labels[i].length > 15 ? labels[i].substring(0,12) + "..." : labels[i];
            ctx.fillText(cleanLabel.toUpperCase(), labelX, labelY);
        }
        ctx.stroke();

        ctx.fillStyle = 'rgba(143, 62, 62, 0.25)';
        ctx.strokeStyle = 'rgba(143, 62, 62, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < numAxes; i++) {
            const val = values[i] / 10;
            const angle = (Math.PI * 2 * i) / numAxes - Math.PI / 2;
            const x = centerX + radius * val * Math.cos(angle);
            const y = centerY + radius * val * Math.sin(angle);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }

    // --- MAP ROOM (HISTORY LOGS) ---
    function initForensicLogView() {
        const container = document.getElementById('log-list');
        const backBtn = document.querySelector('.back-to-path');
        backBtn.onclick = () => navigate('path');

        container.innerHTML = '<p style="text-align:center; font-family: var(--font-typewriter);">Reading map logs...</p>';

        localFetch(`/api/forensic/history?user_id=${state.user.id}`)
            .then(res => res.json())
            .then(history => {
                if (history.length === 0) {
                    container.innerHTML = '<p style="text-align:center; padding:40px; font-style:italic;">The Map Room contains no snapshots yet.</p>';
                    return;
                }
                
                container.innerHTML = history.map(item => {
                    let dataObj = {};
                    try {
                        dataObj = JSON.parse(item.data);
                    } catch(e) {}
                    
                    const stampText = dataObj.descriptiveLabel || "Regional calibration snapshot";
                    
                    return `
                        <div class="entry-card" style="border-left: 2px solid var(--color-primary)">
                            <div class="entry-meta">
                                ${new Date(item.created_at).toLocaleString()} // MAP SNAPSHOT
                            </div>
                            <h3 style="font-family: var(--font-heading); font-size: 1.5rem; color: var(--color-ink);">${item.type.toUpperCase().replace('_', ' ')}</h3>
                            <span class="stamp stamp--warning" style="margin-top: 10px;">${stampText}</span>
                        </div>
                    `;
                }).join('');
            });
    }

    // --- REGISTRY SETTINGS ---
    function initSettingsView() {
        const logoutBtn = document.getElementById('logout-btn');
        const wipeBtn = document.getElementById('delete-data-btn');

        logoutBtn.onclick = logout;
        wipeBtn.onclick = () => {
            if (confirm("Are you sure you want to wipe your coordinates and empty the satchel permanently? This action cannot be reversed.")) {
                panic();
            }
        };
    }

    // --- SHARED JOURNALS (CAMPFIRES) ---
    async function initSharedJournalsView() {
        const listView = document.getElementById('shared-list-view');
        const feedView = document.getElementById('shared-feed-view');
        const grid = document.getElementById('shared-grid');
        const createBtn = document.getElementById('create-shared-btn');
        const joinBtn = document.getElementById('join-shared-btn');
        const backBtn = document.getElementById('back-to-shared-list');
        const titleEl = document.getElementById('shared-campfire-title');
        const entriesFeed = document.getElementById('shared-entries-feed');
        const writeBtn = document.getElementById('write-shared-entry-btn');

        listView.style.display = 'block';
        feedView.style.display = 'none';

        const loadCampfires = async () => {
            grid.innerHTML = '<div style="font-family: var(--font-typewriter); font-size: 0.8rem; text-align: center;">Gathering wood for campfires...</div>';
            try {
                const res = await localFetch(`/api/constellations?user_id=${state.user.id}`);
                if (res.ok) {
                    const list = await res.json();
                    grid.innerHTML = '';
                    if (list.length === 0) {
                        grid.innerHTML = '<p style="text-align:center; width:100%; font-style:italic; padding:40px; font-family: var(--font-handwritten); font-size: 1.5rem;">No campfires have been joined yet.</p>';
                        return;
                    }

                    list.forEach(c => {
                        const card = document.createElement('div');
                        card.className = 'region-item';
                        card.style.cursor = 'pointer';
                        card.innerHTML = `
                            <span class="region-num">Campfire</span>
                            <h4>${c.name}</h4>
                            <p style="font-size:0.9rem; opacity:0.8; margin-top:5px;">Shared ledger with chosen travelers.</p>
                            <small style="font-family: var(--font-typewriter); font-size: 0.75rem; color: var(--color-rose-dark); margin-top: 10px; display: block;">Invite Code: <strong>${c.invite_code}</strong></small>
                            <small style="font-family: var(--font-typewriter); font-size: 0.75rem; opacity: 0.6; display: block; margin-top: 2px;">Created: ${new Date(c.created_at).toLocaleDateString()}</small>
                        `;
                        card.onclick = () => openCampfire(c);
                        grid.appendChild(card);
                    });
                } else {
                    grid.innerHTML = '<p style="text-align:center; width:100%;">Error loading campfires.</p>';
                }
            } catch (e) {
                grid.innerHTML = '<p style="text-align:center; width:100%;">Failed to load campfires.</p>';
            }
        };

        const openCampfire = async (c) => {
            state.activeConstellation = c;
            listView.style.display = 'none';
            feedView.style.display = 'block';
            titleEl.textContent = c.name;
            entriesFeed.innerHTML = '<div style="text-align:center; padding:20px; font-family: var(--font-typewriter);">Reading campfire logs...</div>';
            
            try {
                const res = await localFetch(`/api/entries?user_id=${state.user.id}&constellation_id=${c.id}`);
                if (res.ok) {
                    let entries = await res.json();
                    
                    // Local fallback author mapping
                    const localUsers = JSON.parse(localStorage.getItem('local_users') || '[]');
                    entries = entries.map(e => {
                        if (!e.author_name) {
                            const u = localUsers.find(user => user.id == e.user_id);
                            e.author_name = u ? u.username : (e.user_id == state.user.id ? state.user.username : 'traveler');
                        }
                        return e;
                    });
                    
                    renderEntries(entries, entriesFeed);
                } else {
                    entriesFeed.innerHTML = '<p style="text-align:center">No entries recorded in this campfire ledger.</p>';
                }
            } catch (e) {
                entriesFeed.innerHTML = '<p style="text-align:center">Failed to access campfire records.</p>';
            }
        };

        createBtn.onclick = async () => {
            const name = prompt("Name your Shared Campfire:");
            if (!name) return;
            try {
                const res = await localFetch('/api/constellations', {
                    method: 'POST',
                    body: JSON.stringify({ user_id: state.user.id, name })
                });
                if (res.ok) loadCampfires();
            } catch (e) {
                alert("Failed to build campfire.");
            }
        };

        joinBtn.onclick = async () => {
            const inviteCode = prompt("Enter Campfire Invite Code:");
            if (!inviteCode) return;
            try {
                const res = await localFetch('/api/constellations/join', {
                    method: 'POST',
                    body: JSON.stringify({ user_id: state.user.id, invite_code: inviteCode })
                });
                const json = await res.json();
                if (res.ok) {
                    alert(`Successfully joined: ${json.constellation.name}`);
                    loadCampfires();
                } else {
                    alert(json.error || "Failed to join campfire.");
                }
            } catch (e) {
                alert("Server connection failed.");
            }
        };

        backBtn.onclick = () => {
            state.activeConstellation = null;
            listView.style.display = 'block';
            feedView.style.display = 'none';
        };

        writeBtn.onclick = () => {
            navigate('editor');
        };

        loadCampfires();
    }

    // --- WRITING STUDIO ---
    async function initWritingStudioView() {
        const refList = document.getElementById('studio-ref-list');
        const outlineRows = document.getElementById('outline-rows');
        const newChapTitle = document.getElementById('new-chapter-title');
        const addChapBtn = document.getElementById('add-chapter-btn');
        const msTitle = document.getElementById('manuscript-title');
        const msBody = document.getElementById('manuscript-body');
        const saveMsBtn = document.getElementById('save-manuscript-btn');
        const modal = document.getElementById('ref-detail-modal');
        const modalTitle = document.getElementById('ref-detail-title');
        const modalBody = document.getElementById('ref-detail-body');
        const modalClose = document.getElementById('close-ref-modal-btn');

        let activeOutline = [];

        const renderOutline = () => {
            outlineRows.innerHTML = '';
            if (activeOutline.length === 0) {
                outlineRows.innerHTML = '<p style="font-style:italic; font-size:0.9rem; color: var(--color-ink-soft);">No chapters added to this outline yet.</p>';
                return;
            }
            activeOutline.forEach((chap, idx) => {
                const row = document.createElement('div');
                row.className = 'outline-row';
                row.innerHTML = `
                    <h5>${chap}</h5>
                    <button class="outline-row-remove">Remove</button>
                `;
                row.querySelector('.outline-row-remove').onclick = () => {
                    activeOutline.splice(idx, 1);
                    renderOutline();
                };
                outlineRows.appendChild(row);
            });
        };

        const loadReferences = async () => {
            refList.innerHTML = '<div style="font-family: var(--font-typewriter); font-size: 0.8rem; text-align: center;">Opening reference files...</div>';
            try {
                const entriesRes = await localFetch(`/api/entries?user_id=${state.user.id}`);
                const constsRes = await localFetch(`/api/theme_constellations?user_id=${state.user.id}`);

                let html = '';
                if (entriesRes.ok) {
                    const entries = await entriesRes.json();
                    if (entries.length > 0) {
                        html += '<h5 style="font-family: var(--font-heading); color: var(--color-secondary); margin: 10px 0 5px 0; border-bottom: 1px solid rgba(0,0,0,0.05); padding-bottom: 3px;">Journal Entries</h5>';
                        entries.forEach(e => {
                            html += `
                                <div class="ref-item-card" data-type="entry" data-id="${e.id}">
                                    <h5>${e.title || 'Untraced Path'}</h5>
                                    <small style="color: var(--color-rose-dark); font-family: var(--font-typewriter); font-size: 0.75rem;">${new Date(e.created_at).toLocaleDateString()}</small>
                                </div>
                            `;
                        });
                    }
                }

                if (constsRes.ok) {
                    const consts = await constsRes.json();
                    if (consts.length > 0) {
                        html += '<h5 style="font-family: var(--font-heading); color: var(--color-secondary); margin: 20px 0 5px 0; border-bottom: 1px solid rgba(0,0,0,0.05); padding-bottom: 3px;">Theme Constellations</h5>';
                        consts.forEach(c => {
                            html += `
                                <div class="ref-item-card" data-type="const" data-id="${c.id}">
                                    <h5>${c.name}</h5>
                                    <small style="color: var(--color-rose-dark); font-family: var(--font-typewriter); font-size: 0.75rem;">Star Cluster</small>
                                </div>
                            `;
                        });
                    }
                }

                if (!html) {
                    refList.innerHTML = '<p style="text-align:center; font-style:italic; font-size:0.85rem; padding: 20px; font-family: var(--font-handwritten);">Your references are empty.</p>';
                } else {
                    refList.innerHTML = html;

                    refList.querySelectorAll('.ref-item-card').forEach(card => {
                        card.onclick = async () => {
                            const type = card.dataset.type;
                            const id = card.dataset.id;
                            if (type === 'entry') {
                                const res = await localFetch(`/api/entries?user_id=${state.user.id}`);
                                const entries = await res.json();
                                const entry = entries.find(e => e.id == id);
                                if (entry) {
                                    let content = entry.content;
                                    if (entry.visibility === 'private' && (content.startsWith('ENC:') || content.startsWith('FALLBACK_ENC:'))) {
                                        content = await Crypto.decrypt(content, state.encryptionKey);
                                    }
                                    modalTitle.textContent = entry.title || 'Untraced Path';
                                    modalBody.innerHTML = `
                                        <div style="font-family: var(--font-typewriter); font-size: 0.8rem; margin-bottom: 10px; color: var(--color-rose-dark);">
                                            Visibility: ${entry.visibility.toUpperCase()} // Date: ${new Date(entry.created_at).toLocaleDateString()}
                                        </div>
                                        <div style="white-space: pre-wrap; font-family: var(--font-handwritten); font-size: 1.35rem; line-height: 1.4; color: var(--color-primary);">${content}</div>
                                    `;
                                    modal.style.display = 'block';
                                }
                            } else if (type === 'const') {
                                const resConst = await localFetch(`/api/theme_constellations?user_id=${state.user.id}`);
                                const consts = await resConst.json();
                                const c = consts.find(item => item.id == id);

                                const res = await localFetch(`/api/theme_constellations/entries?constellation_id=${id}`);
                                const entries = await res.json();

                                modalTitle.textContent = `Constellation: ${c ? c.name : 'Cluster'}`;
                                let listHtml = '';
                                for (let i = 0; i < entries.length; i++) {
                                    const e = entries[i];
                                    let content = e.content;
                                    if (e.visibility === 'private' && (content.startsWith('ENC:') || content.startsWith('FALLBACK_ENC:'))) {
                                        content = await Crypto.decrypt(content, state.encryptionKey);
                                    }
                                    listHtml += `
                                        <div style="margin-bottom: 20px; border-left: 2px solid var(--color-rose); padding-left: 10px;">
                                            <strong style="color: var(--color-secondary); font-family: var(--font-heading);">${i+1}. ${e.title || 'Untraced Moment'}</strong>
                                            <div style="font-size:1rem; margin-top:5px; white-space:pre-wrap; font-family: var(--font-body);">${content}</div>
                                        </div>
                                    `;
                                }
                                if (entries.length === 0) {
                                    listHtml = '<p style="font-style:italic;">No moments attached to this constellation yet.</p>';
                                }
                                modalBody.innerHTML = listHtml;
                                modal.style.display = 'block';
                            }
                        };
                    });
                }
            } catch (e) {
                refList.innerHTML = '<p style="text-align:center; color:var(--color-primary);">Error loading reference satchel.</p>';
            }
        };

        const loadManuscripts = async () => {
            try {
                const res = await localFetch(`/api/manuscripts?user_id=${state.user.id}`);
                if (res.ok) {
                    const list = await res.json();
                    if (list.length > 0) {
                        const latest = list[0];
                        msTitle.value = latest.title || '';
                        msBody.value = latest.content || '';
                        
                        let parsedOutline = [];
                        if (latest.outline) {
                            try {
                                parsedOutline = typeof latest.outline === 'string' ? JSON.parse(latest.outline) : latest.outline;
                            } catch (e) {
                                parsedOutline = [];
                            }
                        }
                        activeOutline = parsedOutline;
                    }
                }
                renderOutline();
            } catch (e) {
                console.error("Error loading manuscript:", e);
                renderOutline();
            }
        };

        addChapBtn.onclick = () => {
            const title = newChapTitle.value.trim();
            if (!title) return;
            activeOutline.push(title);
            newChapTitle.value = '';
            renderOutline();
        };

        saveMsBtn.onclick = async () => {
            const title = msTitle.value.trim();
            const content = msBody.value.trim();
            if (!title) {
                alert("Please provide a name for your manuscript draft.");
                return;
            }

            try {
                const res = await localFetch('/api/manuscripts', {
                    method: 'POST',
                    body: JSON.stringify({
                        user_id: state.user.id,
                        title,
                        outline: activeOutline,
                        content
                    })
                });
                if (res.ok) {
                    alert("Manuscript draft saved to ledger.");
                } else {
                    alert("Failed to save manuscript draft.");
                }
            } catch (e) {
                alert("Server connection failed.");
            }
        };

        modalClose.onclick = () => {
            modal.style.display = 'none';
        };

        await loadReferences();
        await loadManuscripts();
    }

    // --- PUBLISH PORTAL ---
    async function initPublishView() {
        const listContainer = document.getElementById('publish-items-list');
        const generateBtn = document.getElementById('generate-zine-btn');
        const previewBox = document.getElementById('zine-preview-box');
        const previewUser = document.getElementById('preview-user');
        const previewTitle = document.getElementById('zine-preview-title');
        const previewFeed = document.getElementById('zine-preview-feed');

        listContainer.innerHTML = '<div style="font-family: var(--font-typewriter); font-size: 0.8rem;">Retrieving publishable trails...</div>';
        previewBox.style.display = 'none';

        try {
            const entriesRes = await localFetch(`/api/entries?user_id=${state.user.id}`);
            const manuscriptsRes = await localFetch(`/api/manuscripts?user_id=${state.user.id}`);

            let html = '';
            let publishableEntries = [];
            let publishableManuscripts = [];

            if (entriesRes.ok) {
                const allEntries = await entriesRes.json();
                publishableEntries = allEntries.filter(e => e.visibility === 'public');
                publishableEntries.forEach(e => {
                    html += `
                        <label style="display: flex; align-items: center; gap: 10px; font-size: 0.95rem; cursor: pointer; padding: 5px; border-bottom: 1px solid rgba(0,0,0,0.03);">
                            <input type="checkbox" class="pub-checkbox" data-type="entry" data-id="${e.id}" checked>
                            <span>[Trail Marker] <strong>${e.title || 'Untraced Path'}</strong> (${new Date(e.created_at).toLocaleDateString()})</span>
                        </label>
                    `;
                });
            }

            if (manuscriptsRes.ok) {
                publishableManuscripts = await manuscriptsRes.json();
                publishableManuscripts.forEach(m => {
                    html += `
                        <label style="display: flex; align-items: center; gap: 10px; font-size: 0.95rem; cursor: pointer; padding: 5px; border-bottom: 1px solid rgba(0,0,0,0.03);">
                            <input type="checkbox" class="pub-checkbox" data-type="ms" data-id="${m.id}">
                            <span>[Manuscript Story] <strong>${m.title || 'Untraced Story'}</strong> (${new Date(m.created_at).toLocaleDateString()})</span>
                        </label>
                    `;
                });
            }

            if (!html) {
                listContainer.innerHTML = '<p style="font-style:italic; font-size:0.9rem; padding: 10px 0; font-family: var(--font-handwritten);">Your public trail markers ledger is blank.</p>';
                generateBtn.disabled = true;
            } else {
                listContainer.innerHTML = html;
                generateBtn.disabled = false;
            }

            generateBtn.onclick = () => {
                const checkboxes = listContainer.querySelectorAll('.pub-checkbox:checked');
                if (checkboxes.length === 0) {
                    alert("Please select at least one item to publish.");
                    return;
                }

                previewUser.textContent = state.user.username;
                previewTitle.textContent = `The Sovereign Map of @${state.user.username}`;
                previewFeed.innerHTML = '';

                checkboxes.forEach(cb => {
                    const type = cb.dataset.type;
                    const id = cb.dataset.id;

                    if (type === 'entry') {
                        const entry = publishableEntries.find(e => e.id == id);
                        if (entry) {
                            const article = document.createElement('article');
                            article.style.borderBottom = '2px dashed var(--color-border)';
                            article.style.paddingBottom = '1.5rem';
                            article.style.marginBottom = '2rem';
                            article.innerHTML = `
                                <small style="font-family: var(--font-typewriter); color: var(--color-rose-dark); font-size: 0.8rem;">TRAIL MARKER // ${new Date(entry.created_at).toLocaleDateString()}</small>
                                <h3 style="font-family: var(--font-heading); font-size: 1.8rem; color: var(--color-primary); margin-top: 5px; margin-bottom: 10px;">${entry.title || 'Untraced Path'}</h3>
                                <div style="font-size: 1.1rem; line-height: 1.7; color: var(--color-ink);">${entry.content.replace(/\n/g, '<br>')}</div>
                                ${entry.themes ? `<div style="margin-top:10px;"><span style="font-size: 0.8rem; background: rgba(0,0,0,0.05); padding: 3px 8px; border-radius: 4px; font-family: var(--font-typewriter);">Theme: ${entry.themes}</span></div>` : ''}
                            `;
                            previewFeed.appendChild(article);
                        }
                    } else if (type === 'ms') {
                        const ms = publishableManuscripts.find(m => m.id == id);
                        if (ms) {
                            const article = document.createElement('article');
                            article.style.borderBottom = '2px dashed var(--color-border)';
                            article.style.paddingBottom = '1.5rem';
                            article.style.marginBottom = '2rem';

                            let chaptersHtml = '';
                            let chapters = [];
                            try {
                                chapters = typeof ms.outline === 'string' ? JSON.parse(ms.outline) : ms.outline;
                            } catch (e) {}

                            if (chapters && chapters.length > 0) {
                                chaptersHtml = `
                                    <div style="margin: 15px 0; padding: 10px; background: rgba(0,0,0,0.02); border-left: 3px solid var(--color-secondary); font-size:0.95rem;">
                                        <strong>Chapters Outline:</strong>
                                        <ul style="margin: 5px 0 0 20px; padding: 0;">
                                            ${chapters.map(c => `<li>${c}</li>`).join('')}
                                        </ul>
                                    </div>
                                `;
                            }

                            article.innerHTML = `
                                <small style="font-family: var(--font-typewriter); color: var(--color-rose-dark); font-size: 0.8rem;">MANUSCRIPT NARRATIVE // ${new Date(ms.created_at).toLocaleDateString()}</small>
                                <h3 style="font-family: var(--font-heading); font-size: 2rem; color: var(--color-primary); margin-top: 5px; margin-bottom: 10px; font-style: italic;">${ms.title || 'Untraced Story'}</h3>
                                ${chaptersHtml}
                                <div style="font-size: 1.15rem; line-height: 1.8; color: var(--color-ink); white-space: pre-wrap; font-family: var(--font-handwritten);">${ms.content}</div>
                            `;
                            previewFeed.appendChild(article);
                        }
                    }
                });

                previewBox.style.display = 'block';
                previewBox.scrollIntoView({ behavior: 'smooth' });
            };
        } catch (e) {
            listContainer.innerHTML = '<p style="text-align:center; color:var(--color-primary);">Connection error.</p>';
        }
    }

    // --- PRESERVATION ARCHIVE ---
    async function initArchiveView() {
        const grid = document.getElementById('archive-artifacts-grid');
        const addBtn = document.getElementById('add-artifact-btn');
        const calList = document.getElementById('archive-calibrations-list');
        const previewPanel = document.getElementById('artifact-preview-panel');
        const modal = document.getElementById('add-artifact-modal');
        const saveBtn = document.getElementById('save-artifact-btn');
        const closeBtn = document.getElementById('close-artifact-modal-btn');
        
        const artName = document.getElementById('art-name');
        const artType = document.getElementById('art-type');
        const artFilePath = document.getElementById('art-file-path');
        const artNotes = document.getElementById('art-notes');

        const loadArtifacts = async () => {
            grid.innerHTML = '<div style="font-family: var(--font-typewriter); font-size: 0.8rem; grid-column: 1/-1; text-align: center;">Unlocking artifacts vault...</div>';
            try {
                const res = await localFetch(`/api/artifacts?user_id=${state.user.id}`);
                if (res.ok) {
                    const list = await res.json();
                    grid.innerHTML = '';
                    if (list.length === 0) {
                        grid.innerHTML = '<p style="text-align:center; grid-column: 1/-1; padding: 40px; font-style:italic; font-family: var(--font-handwritten); font-size: 1.4rem;">No vaulted artifacts preserved yet.</p>';
                        return;
                    }

                    list.forEach(a => {
                        const card = document.createElement('div');
                        card.className = 'polaroid-card';
                        
                        let mockType = 'OBJECT';
                        if (a.type === 'photo') mockType = 'PHOTO';
                        else if (a.type === 'letter') mockType = 'LETTER';
                        else if (a.type === 'voice') mockType = 'VOICE';

                        card.innerHTML = `
                            <span class="badge-type">${mockType}</span>
                            <div class="polaroid-image-mock">
                                ${a.type === 'photo' ? '📷' : a.type === 'letter' ? '✉️' : a.type === 'voice' ? '🎙️' : '🔑'}
                            </div>
                            <div class="polaroid-caption">${a.name}</div>
                        `;
                        card.onclick = () => showArtifactDetail(a);
                        grid.appendChild(card);
                    });
                }
            } catch (e) {
                grid.innerHTML = '<p style="text-align:center; grid-column:1/-1; color:var(--color-primary);">Error loading vault assets.</p>';
            }
        };

        const showArtifactDetail = (a) => {
            let mockMedia = '';
            if (a.type === 'photo') {
                mockMedia = `<div style="width:100%; height:180px; background: #e0dcd3; border: 1px solid var(--color-border); display:flex; align-items:center; justify-content:center; font-size:3rem; margin-bottom: 15px;">🖼️</div>`;
            } else if (a.type === 'voice') {
                mockMedia = `
                    <div style="background: rgba(0,0,0,0.03); padding: 15px; border: 1px solid var(--color-border); border-radius: 4px; margin-bottom: 15px; text-align: center;">
                        <span style="font-size: 2rem;">🎙️</span>
                        <div style="font-family: var(--font-typewriter); font-size: 0.8rem; margin: 5px 0;">preservation_audio.wav</div>
                        <div style="display:flex; justify-content:center; gap: 10px; margin-top: 10px;">
                            <button class="paper-btn" style="padding: 2px 10px; font-size: 0.8rem;">Play</button>
                            <button class="paper-btn" style="padding: 2px 10px; font-size: 0.8rem;">Pause</button>
                        </div>
                    </div>
                `;
            } else if (a.type === 'letter') {
                mockMedia = `<div style="width:100%; height:120px; background: #faf8f5; border: 1px dashed var(--color-border); display:flex; align-items:center; justify-content:center; font-size:2.5rem; margin-bottom: 15px;">📄</div>`;
            } else {
                mockMedia = `<div style="width:100%; height:100px; background: #eee; border: 1px solid var(--color-border); display:flex; align-items:center; justify-content:center; font-size:2rem; margin-bottom: 15px;">🗝️</div>`;
            }

            previewPanel.innerHTML = `
                <span class="stamp stamp--observed">${a.type.toUpperCase()}</span>
                <h3 style="font-family: var(--font-heading); font-size: 1.8rem; color: var(--color-primary); margin-bottom: 0.5rem;">${a.name}</h3>
                <small style="display:block; margin-bottom: 15px; font-family: var(--font-typewriter); font-size: 0.75rem; color: var(--color-rose-dark);">Archived: ${new Date(a.created_at).toLocaleString()}</small>
                ${mockMedia}
                <h5 style="font-family: var(--font-heading); color: var(--color-secondary); margin-bottom: 5px;">Preservation Notes:</h5>
                <div style="font-family: var(--font-handwritten); font-size: 1.35rem; line-height: 1.4; color: var(--color-primary); min-height: 100px; padding-top: 10px; border-top: 1px dashed var(--color-border);">${a.notes || 'No notes recorded.'}</div>
            `;
        };

        const loadCalibrations = async () => {
            calList.innerHTML = '<div style="font-family: var(--font-typewriter); font-size: 0.8rem; text-align: center;">Opening map snapshots...</div>';
            try {
                const res = await localFetch(`/api/forensic/history?user_id=${state.user.id}`);
                if (res.ok) {
                    const list = await res.json();
                    if (list.length === 0) {
                        calList.innerHTML = '<p style="font-style:italic; font-size:0.9rem; padding: 10px 0;">No calibration snapshots found in Map Room.</p>';
                        return;
                    }
                    calList.innerHTML = '';
                    list.forEach(item => {
                        const row = document.createElement('div');
                        row.className = 'ref-item-card';
                        let dataObj = {};
                        try {
                            dataObj = typeof item.data === 'string' ? JSON.parse(item.data) : item.data;
                        } catch(e) {}

                        const label = dataObj.descriptiveLabel || "Regional calibration snapshot";
                        row.innerHTML = `
                            <h5>${item.type.toUpperCase().replace('_', ' ')}</h5>
                            <small style="color: var(--color-rose-dark); font-family: var(--font-typewriter); font-size: 0.75rem; display:block; margin: 3px 0;">Score: ${item.score} // ${new Date(item.created_at).toLocaleDateString()}</small>
                            <p style="font-size:0.85rem; opacity:0.8; white-space:nowrap; text-overflow:ellipsis; overflow:hidden;">${label}</p>
                        `;
                        row.onclick = () => showCalibrationDetail(item, dataObj);
                        calList.appendChild(row);
                    });
                }
            } catch(e) {
                calList.innerHTML = '<p style="color:var(--color-primary); font-size:0.85rem;">Failed to load calibration logs.</p>';
            }
        };

        const showCalibrationDetail = (item, dataObj) => {
            let detailHtml = '';
            if (dataObj.answers) {
                detailHtml = '<h5 style="font-family: var(--font-heading); color: var(--color-secondary); margin-top: 15px; margin-bottom: 5px;">Response Coordinates:</h5>';
                Object.entries(dataObj.answers).forEach(([q, a]) => {
                    detailHtml += `
                        <div style="margin-bottom: 10px; font-size: 0.9rem; border-bottom: 1px dashed rgba(0,0,0,0.05); padding-bottom: 5px;">
                            <strong style="display:block; color: var(--color-ink-soft);">${q.replace(/_/g, ' ')}:</strong>
                            <span style="font-family: var(--font-handwritten); font-size: 1.25rem; color: var(--color-primary);">${a}</span>
                        </div>
                    `;
                });
            } else if (dataObj.questions && dataObj.answers) {
                detailHtml = '<h5 style="font-family: var(--font-heading); color: var(--color-secondary); margin-top: 15px; margin-bottom: 5px;">Friction Scores:</h5>';
                const qs = dataObj.questions || [];
                if (Array.isArray(dataObj.answers)) {
                    qs.forEach((q, idx) => {
                        detailHtml += `
                            <div style="display:flex; justify-content:space-between; font-size:0.9rem; margin-bottom:5px;">
                                <span>${q}:</span>
                                <strong style="color: var(--color-primary);">${dataObj.answers[idx]}/10</strong>
                            </div>
                        `;
                    });
                }
            }

            const label = dataObj.descriptiveLabel || "Regional calibration snapshot";

            previewPanel.innerHTML = `
                <span class="stamp stamp--warning">CALIBRATION</span>
                <h3 style="font-family: var(--font-heading); font-size: 1.8rem; color: var(--color-primary); margin-bottom: 0.5rem;">${item.type.toUpperCase().replace('_', ' ')}</h3>
                <small style="display:block; margin-bottom: 15px; font-family: var(--font-typewriter); font-size: 0.75rem; color: var(--color-rose-dark);">Calibrated: ${new Date(item.created_at).toLocaleString()}</small>
                
                <div style="background: rgba(0,0,0,0.02); padding: 15px; border: 1px solid var(--color-border); border-radius: 4px; margin-bottom: 15px;">
                    <div style="font-size:0.8rem; font-family: var(--font-typewriter); text-transform: uppercase;">Calibration Result:</div>
                    <div style="font-family: var(--font-heading); font-size:1.35rem; color: var(--color-secondary); font-style:italic; margin-top:5px;">${label}</div>
                </div>
                
                ${detailHtml}
            `;
        };

        addBtn.onclick = () => {
            modal.style.display = 'block';
        };

        closeBtn.onclick = () => {
            modal.style.display = 'none';
        };

        saveBtn.onclick = async () => {
            const name = artName.value.trim();
            const type = artType.value;
            const filePath = artFilePath.value.trim();
            const notes = artNotes.value.trim();

            if (!name) {
                alert("Please provide a name for this artifact.");
                return;
            }

            try {
                const res = await localFetch('/api/artifacts', {
                    method: 'POST',
                    body: JSON.stringify({
                        user_id: state.user.id,
                        name,
                        type,
                        file_path: filePath,
                        notes
                    })
                });
                if (res.ok) {
                    modal.style.display = 'none';
                    artName.value = '';
                    artFilePath.value = '';
                    artNotes.value = '';
                    await loadArtifacts();
                } else {
                    alert("Failed to vault artifact.");
                }
            } catch (e) {
                alert("Failed to vault artifact.");
            }
        };

        await loadArtifacts();
        await loadCalibrations();
    }

    // --- EXPLORER'S DESK VIEW ---
    function initDeskView() {
        const deskItems = document.querySelectorAll('.desk-item');
        deskItems.forEach(item => {
            item.onclick = () => {
                const targetView = item.dataset.view;
                if (targetView) {
                    navigate(targetView);
                }
            };
        });

        // Candle light toggle
        const candleItem = document.getElementById('item-candle');
        if (candleItem) {
            candleItem.onclick = () => {
                document.body.classList.toggle('night-mode');
                if (document.body.classList.contains('night-mode')) {
                    document.documentElement.style.setProperty('--background-lightness', '15%');
                    document.documentElement.style.setProperty('--color-parchment', 'hsl(210, 25%, 12%)');
                    document.documentElement.style.setProperty('--color-paper', 'hsl(210, 15%, 15%)');
                    document.documentElement.style.setProperty('--color-ink', 'hsl(38, 25%, 88%)');
                    document.documentElement.style.setProperty('--color-ink-soft', '#e2e8f0');
                    document.documentElement.style.setProperty('--color-border', 'rgba(255,255,255,0.15)');
                } else {
                    document.documentElement.style.setProperty('--background-lightness', '88%');
                    document.documentElement.style.setProperty('--color-parchment', 'hsl(38, 25%, 88%)');
                    document.documentElement.style.setProperty('--color-paper', '#fcfaf2');
                    document.documentElement.style.setProperty('--color-ink', 'hsl(210, 15%, 12%)');
                    document.documentElement.style.setProperty('--color-ink-soft', '#282726');
                    document.documentElement.style.setProperty('--color-border', 'hsl(30, 15%, 72%)');
                }
            };
        }

        // Quote rotation
        const deskQuote = document.getElementById('desk-quote');
        if (deskQuote) {
            const workspaceQuotes = [
                "\"Some roads were inherited before they were chosen.\"",
                "\"The compass was never broken. It was listening to someone else's north.\"",
                "\"You kept calling it confusion until you saw the map.\"",
                "\"A border is simply where one story ends and another begins.\"",
                "\"Memory is not an archive. It is weather over old terrain.\"",
                "\"The stars never demanded perfection. Only orientation.\"",
                "\"You are allowed to retire maps that once kept you alive.\"",
                "\"The safest place to lose yourself is on paper.\"",
                "\"Your life did not happen in chapters. It happened in intersections.\"",
                "\"The first honest map is usually ugly.\"",
                "\"The act of naming a thing is often the first shelter built against it.\""
            ];
            const randIdx = Math.floor(Math.random() * workspaceQuotes.length);
            deskQuote.textContent = workspaceQuotes[randIdx];
        }
    }

    // --- ANCIENT MAPMAKER MARGINALIA ---
    function initMarginaliaView() {
        const container = document.getElementById('marginalia-notes-container');
        container.innerHTML = '<div style="font-family: var(--font-typewriter); font-size: 0.8rem; text-align: center;">Opening journal margins...</div>';

        localFetch(`/api/entries?user_id=${state.user.id}`)
            .then(res => res.json())
            .then(entries => {
                if (entries.length === 0) {
                    container.innerHTML = `
                        <div style="text-align: center; font-family: var(--font-handwritten); font-size: 1.6rem; color: var(--color-rose-dark); padding: 40px 0;">
                            The margins remain clean. Write your first journal entry, name your weather, or tag a landmark, and the mapmaker will leave annotations.
                        </div>
                    `;
                    return;
                }

                const observations = [];
                observations.push("The compass was never broken. It was listening to someone else's north.");

                const weatherTypes = entries.map(e => e.weather ? e.weather.toLowerCase().trim() : '').filter(Boolean);
                if (weatherTypes.length > 0) {
                    const uniqueWeather = [...new Set(weatherTypes)];
                    observations.push(`The weather ledger shows a persistence of ${uniqueWeather.join(' and ')}. Storm systems blow in, but the mountain remains.`);
                }

                const people = entries.map(e => e.people ? e.people.split(',') : []).flat().map(p => p.trim()).filter(Boolean);
                if (people.length > 1) {
                    const occurrences = {};
                    people.forEach(p => occurrences[p] = (occurrences[p] || 0) + 1);
                    const topPerson = Object.entries(occurrences).sort((a,b) => b[1] - a[1])[0];
                    if (topPerson && topPerson[1] > 1) {
                        observations.push(`I've noticed this river (${topPerson[0]}) appears repeatedly whenever the weather shifts. Keep watch of the banks.`);
                    }
                }

                const eras = entries.map(e => e.era ? e.era.toLowerCase().trim() : '').filter(Boolean);
                if (eras.length > 1) {
                    observations.push("Three roads separated by twelve years appear to have been drawn by the same hand.");
                } else {
                    observations.push("Perhaps this isn't a new forest. Perhaps you've returned to an old one by another path.");
                }

                const themes = entries.map(e => e.themes ? e.themes.toLowerCase() : '');
                const hasBorders = themes.some(t => t.includes('border') || t.includes('boundary') || t.includes('gate'));
                if (hasBorders) {
                    observations.push("A border is simply where one story ends and another begins. You are allowed to retire maps that once kept you alive.");
                } else {
                    observations.push("You kept calling it confusion until you unrolled the coordinates map.");
                }

                container.innerHTML = observations.map((obs, idx) => `
                    <div class="marginal-note-item" style="animation-delay: ${idx * 0.4}s;">
                        “${obs}”
                    </div>
                `).join('');
            });
    }

    document.querySelectorAll('.nav-sticker').forEach(btn => {
        btn.addEventListener('click', (e) => {
            if (state.user) {
                navigate(e.target.dataset.view, { clearContext: true });
            }
        });
    });

    init();
});
