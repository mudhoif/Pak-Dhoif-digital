/* cs.js — widget "Tanya CS" di pojok kanan bawah (halaman publik dan murid). Jawaban datang dari server (CS.gs); kunci AI tidak pernah ada di sini. */
'use strict';
const CS = {
  el: null, buka: false, sibuk: false, uid: null, d: null,
  kosong: () => ({ sesi: Math.random().toString(36).slice(2, 12) + Date.now().toString(36), pesan: [] }),

  /* dipanggil setiap selesai pindah halaman: tampil, sembunyi, atau mulai percakapan baru bila akun berganti */
  pasang() {
    const s = situs(), r = Router.urai(location.hash), tampil = s.CS_AKTIF === 'ya' && r.tata !== 'a' && r.kunci !== 'm/kuis' && r.kunci !== 'm/asesmen', uid = Sesi.me ? Sesi.me.id : '';
    document.body.classList.toggle('ada-cs', tampil); if (!tampil) { if (this.el) { this.tutup(); this.el.hidden = true; } return; }
    if (this.uid !== uid) { const l = simpanan.ambil('kk_cs', sessionStorage); this.d = l && l.uid === uid && l.sesi && Array.isArray(l.pesan) ? l : this.kosong(); this.uid = uid; this.sibuk = false; if (this.el) { this.simpan(); this.lukis(); } }
    if (!this.el) this.buat(); this.el.hidden = false; this.el.dataset.tata = r.tata; this.el.classList.toggle('naik2', r.kunci === 'produk');
    $('.cs-nama', this.el).textContent = s.CS_NAMA || 'Tanya CS'; if (!this.d.pesan.length && this.sapaan !== s.CS_SAPAAN + s.CS_SARAN) this.lukis();
  },
  buat() {
    const e = this.el = document.createElement('div'); e.className = 'cs';
    e.innerHTML = String(H`<button class="cs-tbl" type="button" aria-expanded="false" aria-controls="cs-panel">${ikon('headset')}<span>Tanya CS</span></button>
    <section class="cs-panel" id="cs-panel" role="dialog" aria-label="Tanya CS" hidden><header><span class="bulat e">${ikon('headset')}</span><div class="isi1"><b class="cs-nama"></b><small>Menjawab otomatis kapan saja</small></div><button class="tik" type="button" data-cs="ulang" aria-label="Mulai percakapan baru" title="Mulai percakapan baru">${ikon('rotate-ccw', 's')}</button><button class="tik" type="button" data-cs="tutup" aria-label="Tutup" title="Tutup">${ikon('x')}</button></header>
    <div class="cs-isi" role="log" aria-live="polite" tabindex="0" aria-label="Percakapan"></div>
    <form novalidate><textarea rows="1" maxlength="500" placeholder="Tulis pertanyaan…" aria-label="Pertanyaan Anda" enterkeyhint="send"></textarea><button class="tbl" aria-label="Kirim">${ikon('send', 's')}</button></form><p class="cs-kaki">Jawaban otomatis bisa keliru dan percakapan dicatat. Jangan tulis kata sandi di sini.</p></section>`);
    document.body.append(e); const f = $('form', e), t = $('textarea', e);
    $('.cs-tbl', e).onclick = () => this.bukaPanel(); f.onsubmit = x => { x.preventDefault(); this.tanya(t.value); };
    t.oninput = () => { t.style.height = 'auto'; t.style.height = Math.min(110, t.scrollHeight + 2) + 'px'; }; t.onkeydown = x => { if (x.key === 'Enter' && !x.shiftKey && !x.isComposing) { x.preventDefault(); this.tanya(t.value); } };
    document.addEventListener('keydown', x => { if (x.key === 'Escape' && this.buka && !Modal.aktif()) this.tutup(true); });
    e.addEventListener('click', x => {
      const b = x.target.closest('[data-cs]'), a = x.target.closest('a[href^="#/"]'); if (a && innerWidth < 560) this.tutup(); if (!b) return;
      if (b.dataset.cs === 'tutup') this.tutup(true); else if (b.dataset.cs === 'ulang') { this.d = this.kosong(); this.sibuk = false; this.simpan(); this.lukis(); t.focus(); } else if (b.dataset.cs === 'saran') this.tanya(b.textContent); else if (b.dataset.cs === 'lagi') { const p = this.d.pesan; while (p.length && p[p.length - 1].d !== 'u') p.pop(); const q = p.pop(); if (q) this.tanya(q.t); }
    });
    if (window.visualViewport) { const vv = window.visualViewport, atur = () => { e.style.setProperty('--cs-h', vv.height + 'px'); e.style.setProperty('--cs-b', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px'); }; vv.addEventListener('resize', atur); vv.addEventListener('scroll', atur); }      // keyboard ponsel tidak menutupi kolom tulis
    this.lukis();
  },
  bukaPanel() { this.buka = true; this.el.classList.add('on'); $('.cs-panel', this.el).hidden = false; $('.cs-tbl', this.el).setAttribute('aria-expanded', 'true'); this.kebawah(); if (innerWidth >= 560) $('textarea', this.el).focus(); else $('[data-cs=tutup]', this.el).focus({ preventScroll: true }); },
  tutup(fokus) { if (!this.buka) return; this.buka = false; this.el.classList.remove('on'); $('.cs-panel', this.el).hidden = true; const b = $('.cs-tbl', this.el); b.setAttribute('aria-expanded', 'false'); if (fokus) b.focus({ preventScroll: true }); },
  simpan() { this.d.uid = this.uid; this.d.pesan = this.d.pesan.slice(-40); simpanan.taruh('kk_cs', this.d, sessionStorage); },           // hanya selama tab ini terbuka
  kebawah() { const i = $('.cs-isi', this.el), akhir = i.lastElementChild; i.scrollTop = i.scrollHeight; if (akhir && akhir.offsetHeight > i.clientHeight - 60) i.scrollTop = akhir.offsetTop - i.offsetTop - 12; },
  lukis() {
    const s = situs(), p = this.d.pesan, saran = String(s.CS_SARAN || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 5); this.sapaan = s.CS_SAPAAN + s.CS_SARAN;
    $('.cs-isi', this.el).innerHTML = String(H`<div class="cs-p">${this.rapi(s.CS_SAPAAN || 'Halo! Ada yang bisa dibantu?')}</div>${p.length || !saran.length ? '' : H`<div class="cs-saran">${saran.map(x => H`<button type="button" class="chip" data-cs="saran">${x}</button>`)}</div>`}${p.map((x, i) => x.d === 'u' ? H`<div class="cs-p u">${x.t}</div>` : H`<div class="cs-p ${x.er ? 'er' : ''}">${this.rapi(x.t)}${x.a ? this.admin(s, i) : ''}${x.er && i === p.length - 1 ? H`<div class="baris"><button type="button" class="tbl k g" data-cs="lagi">Coba lagi</button></div>` : ''}</div>`)}${this.sibuk ? H`<div class="cs-p tik3" aria-label="Sedang menulis jawaban"><i></i><i></i><i></i></div>` : ''}`);
    $('form .tbl', this.el).disabled = this.sibuk; this.kebawah();
  },
  admin(s, i) { const q = (this.d.pesan.slice(0, i).reverse().find(x => x.d === 'u') || {}).t || '', wa = waUrl(s.WA_ADMIN, 'Halo, saya mau bertanya: ' + q); return H`<div class="baris">${wa && H`<a class="tbl k" href="${wa}" target="_blank" rel="noopener">${ikon('message-circle', 's')} WhatsApp admin</a>`}<a class="tbl k g" href="#/kontak">Halaman Kontak</a></div>`; },
  async tanya(q) {
    q = String(q || '').trim().slice(0, 500); if (this.sibuk || q.length < 2) return;
    const d = this.d, t = $('textarea', this.el), riwayat = d.pesan.filter(x => !x.er).slice(-6).map(x => ({ d: x.d, t: x.t.slice(0, 500) }));
    t.value = ''; t.style.height = 'auto'; d.pesan.push({ d: 'u', t: q }); this.sibuk = true; this.lukis(); if (!this.el.contains(document.activeElement)) (innerWidth >= 560 ? t : $('.cs-isi', this.el)).focus({ preventScroll: true }); let r;
    try { const h = await T('cs.tanya', { pesan: q, sesi: d.sesi, riwayat }, { diam: true }); r = { d: 'c', t: h.jawab, a: h.admin ? 1 : 0 }; }
    catch (e) { r = { d: 'c', t: e.code === 'JARINGAN' ? 'Jawabannya belum sampai. Periksa koneksi internet Anda, lalu coba lagi.' : e.message, er: 1, a: e.code === 'RATE_LIMIT' ? 0 : 1 }; }
    if (this.d !== d) return;                                              // percakapan sudah diganti (keluar akun atau mulai baru)
    d.pesan.push(r); this.sibuk = false; this.simpan(); this.lukis();
  },
  /* teks jawaban → HTML aman: hanya tebal, butir, dan tautan ke halaman situs atau https */
  rapi(teks) {
    const baris = s => { const o = [], re = /\*\*([^\n]+?)\*\*|\[([^\]\n]+)\]\(([^)\s]+)\)|(https:\/\/[^\s<>()]+[^\s<>().,;:!?]|#\/[\w\/?=&%-]+)/g; let i = 0, m; while ((m = re.exec(s))) { o.push(s.slice(i, m.index)); i = re.lastIndex; const a = m[3] || m[4]; o.push(m[1] ? H`<b>${baris(m[1])}</b>` : /^#\/[\w\/?=&%.-]*$/.test(a) ? H`<a href="${a}">${m[2] || 'Buka halaman'}</a>` : /^https:\/\//.test(a) ? H`<a href="${a}" target="_blank" rel="noopener">${m[2] || a}</a>` : m[2]); } o.push(s.slice(i)); return o; };
    const o = []; let ul = null; String(teks || '').split('\n').forEach(s => { const b = s.match(/^\s*[-•*]\s+(.+)/); if (b) { if (!ul) o.push(ul = []); ul.push(b[1]); } else { ul = null; if (s.trim()) o.push(s); } });
    return o.map(x => Array.isArray(x) ? H`<ul>${x.map(y => H`<li>${baris(y)}</li>`)}</ul>` : H`<p>${baris(x)}</p>`);
  }
};
CS.pasang();
