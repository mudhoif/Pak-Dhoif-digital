/* editor.js — editor naskah seperti Word: perataan, huruf, ukuran, warna, daftar, tautan, gambar, tabel. Dipakai di formulir kelas, episode, asesmen, unjuk karya, dan blog.
   Hasilnya HTML bersih yang diawali NASKAH (lihat inti.js). Server membersihkannya sekali lagi sebelum disimpan. */
'use strict';
const EDT_HURUF = [['', 'Huruf situs'], ['Arial', 'Arial'], ['Verdana', 'Verdana'], ['Georgia', 'Georgia'], ['Times New Roman', 'Times New Roman'], ['Courier New', 'Courier New']], EDT_UKURAN = [12, 13, 14, 16, 18, 20, 24, 28, 32, 40];
const EDT_GAYA = [['p', 'Paragraf'], ['h2', 'Judul besar'], ['h3', 'Judul sedang'], ['h4', 'Judul kecil'], ['blockquote', 'Kutipan'], ['pre', 'Kode program']];
const EDT_WARNA = ['#141C22', '#55636C', '#991B1B', '#DC2626', '#C2410C', '#B45309', '#166534', '#1A7A60', '#17494E', '#1F5FAE', '#1D4ED8', '#6B46B8', '#BE185D', '#FFFFFF'], EDT_SOROT = ['#FFF3A3', '#FFD9A8', '#FFD1D1', '#FBD3EA', '#E4D9FB', '#CFE2FF', '#C9F3E4', '#E3EBF1'];
const EDT_ALAT = [
  [['undo', 'undo-2', 'Batalkan (Ctrl+Z)'], ['redo', 'redo-2', 'Ulangi (Ctrl+Y)']],
  ['gaya', 'huruf', 'ukuran'],
  [['bold', 'bold', 'Tebal (Ctrl+B)'], ['italic', 'italic', 'Miring (Ctrl+I)'], ['underline', 'underline', 'Garis bawah (Ctrl+U)'], ['strikeThrough', 'strikethrough', 'Coret'], ['superscript', 'superscript', 'Pangkat'], ['subscript', 'subscript', 'Indeks bawah']],
  [['p:warna', 'baseline', 'Warna tulisan'], ['p:sorot', 'highlighter', 'Warna sorotan']],
  [['justifyLeft', 'align-left', 'Rata kiri'], ['justifyCenter', 'align-center', 'Rata tengah'], ['justifyRight', 'align-right', 'Rata kanan'], ['justifyFull', 'align-justify', 'Rata kiri dan kanan']],
  [['insertUnorderedList', 'list', 'Daftar titik'], ['insertOrderedList', 'list-ordered', 'Daftar angka'], ['menjorok-', 'indent-decrease', 'Kurangi jarak kiri'], ['menjorok+', 'indent-increase', 'Tambah jarak kiri'], ['p:jarak', 'unfold-vertical', 'Jarak baris']],
  [['p:tautan', 'link', 'Tautan'], ['gambar', 'image-plus', 'Sisipkan gambar'], ['p:tabel', 'table', 'Tabel'], ['insertHorizontalRule', 'minus', 'Garis pemisah'], ['bersih', 'remove-formatting', 'Hapus format']],
  [['layar', 'maximize', 'Layar penuh']]
];
const tekstahu = s => String(s || '').split(/\n/).map(x => '<p>' + (esc(x) || '<br>') + '</p>').join('');
/* o: { n, l, v, k, maks, contoh, tinggi } */
function Editor(o) {
  const v = o.v || '', kata = v.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length, id = 'e' + (++_no), pilih = (k, d, l) => H`<select data-edt-pilih="${k}" aria-label="${l}" title="${l}">${d.map(x => H`<option value="${Array.isArray(x) ? x[0] : x}">${Array.isArray(x) ? x[1] : x}</option>`)}</select>`;
  return H`<div class="isian penuh2" data-n="${o.n}"><span class="lbl" id="${id}">${o.l}</span><div class="edt" data-edt data-maks="${o.maks || 30000}" ${o.tinggi ? mentah('style="--edt:' + o.tinggi + 'px"') : ''}>
  <div class="edt-a" role="toolbar" aria-label="Alat tulis untuk ${o.l}">${EDT_ALAT.map(g => H`<div class="edt-g">${g.map(x => x === 'gaya' ? pilih('gaya', EDT_GAYA, 'Gaya tulisan') : x === 'huruf' ? pilih('huruf', EDT_HURUF, 'Jenis huruf') : x === 'ukuran' ? pilih('ukuran', [['', 'Ukuran']].concat(EDT_UKURAN.map(u => [u, u])), 'Ukuran huruf') : H`<button type="button" data-edt-a="${x[0]}" title="${x[2]}" aria-label="${x[2]}">${ikon(x[1], 's')}</button>`)}</div>`)}</div>
  <div class="edt-p" hidden></div><div class="nk edt-i ${v ? '' : 'ksg'}" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="${id}" data-contoh="${o.contoh || 'Tulis di sini…'}" spellcheck="false">${mentah(bernaskah(v) ? bersihNaskah(v) : v ? tekstahu(v) : '')}</div>
  <div class="edt-k"><span>${kata.toLocaleString('id-ID')} kata</span><span class="edt-s" role="status"></span></div><textarea name="${o.n}" hidden>${v}</textarea><input type="file" accept="image/jpeg,image/png,image/webp" hidden></div>${o.k && H`<small>${o.k}</small>`}<span class="er" role="alert"></span></div>`;
}
/* daftar dari Word datang sebagai paragraf bertanda titik atau angka; dijadikan daftar sungguhan */
function rapikanWord(h) {
  if (!/mso-list/i.test(h)) return h; const D = new DOMParser().parseFromString(h, 'text/html'); let kini = null, lalu = null;
  $$('p,h1,h2,h3,h4,h5,h6', D).forEach(p => { if (!/mso-list:\s*l\d/i.test(p.getAttribute('style') || '')) { kini = null; return; } const t = $$('span', p).find(s => /mso-list:\s*ignore/i.test(s.getAttribute('style') || '')), jenis = t && /^\s*(\d+|[a-z]{1,3})[.)]/i.test(t.textContent) ? 'ol' : 'ul'; if (t) t.remove(); if (!kini || kini.tagName.toLowerCase() !== jenis || lalu !== p.previousElementSibling) { kini = D.createElement(jenis); p.before(kini); } const l = D.createElement('li'); while (p.firstChild) l.append(p.firstChild); kini.append(l); p.remove(); lalu = kini; });
  return D.body.innerHTML;
}
const Edt = {
  k: null, r: null, gbr: null,                                                     // kotak yang aktif, pilihan teks terakhir, gambar yang dipilih
  isi: k => $('.edt-i', k), dari: x => x && x.closest ? x.closest('[data-edt]') : null,
  simpanan() { const s = getSelection(); if (!s.rangeCount) return; const a = s.getRangeAt(0), n = a.commonAncestorContainer, k = this.dari(n.nodeType === 1 ? n : n.parentElement); if (k && this.isi(k).contains(n)) { this.k = k; this.r = a.cloneRange(); this.status(k); } },
  fokus(k) { const i = this.isi(k); if (this.k !== k || !this.r || !i.contains(this.r.commonAncestorContainer)) { this.k = k; i.focus({ preventScroll: true }); if (!i.firstChild) i.innerHTML = '<p><br></p>'; const a = document.createRange(); a.selectNodeContents(i); a.collapse(false); this.r = a; } else i.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(this.r); },
  perintah(k, n, v, css) { this.fokus(k); document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, css !== false); const ya = document.execCommand(n, false, v === undefined ? null : v); this.ubah(k); return ya; },
  /* paragraf, judul, butir daftar, atau sel yang tersentuh pilihan */
  blok(k) { const i = this.isi(k), a = this.r; if (!a) return []; const S = 'p,h2,h3,h4,li,blockquote,pre,div', d = $$(S, i).filter(x => a.intersectsNode(x) && !$(S, x)); if (d.length) return d; let n = a.startContainer; n = n.nodeType === 1 ? n : n.parentElement; const b = n && n.closest(S); return b && i.contains(b) && b !== i ? [b] : []; },
  dalam(k, s) { let n = this.r && this.r.startContainer; n = n && (n.nodeType === 1 ? n : n.parentElement); const x = n && n.closest(s); return x && this.isi(k).contains(x) && x !== this.isi(k) ? x : null; },
  lakukan(k, a) {
    if (a.slice(0, 2) === 'p:') return this.panel(k, a.slice(2)); if (a === 'gambar') { this.fokus(k); return $('input[type=file]', k).click(); } if (a === 'layar') return this.layar(k, !k.classList.contains('penuh'));
    if (a === 'menjorok+' || a === 'menjorok-') {
      const tambah = a === 'menjorok+'; this.fokus(k); if (this.dalam(k, 'li')) { document.execCommand(tambah ? 'indent' : 'outdent'); return this.ubah(k); }
      this.blok(k).forEach(b => { const n = Math.min(20, Math.max(0, (parseInt(b.style.marginLeft) || 0) + (tambah ? 2 : -2))); b.style.marginLeft = n ? n + 'em' : ''; }); return this.ubah(k);
    }
    if (a === 'bersih') { this.fokus(k); document.execCommand('removeFormat'); if (!this.dalam(k, 'li,td,th')) document.execCommand('formatBlock', false, 'p'); this.blok(k).forEach(b => b.removeAttribute('style')); return this.ubah(k); }
    if (a === 'insertHorizontalRule') return this.sisip(k, '<hr><p><br></p>'); this.perintah(k, a, null, !/^(bold|italic|underline|strike|su[bp])/.test(a));
  },
  pilih(k, n, v) {
    if (n === 'gaya') { const kini = this.dalam(k, 'blockquote'); if (kini && v !== 'blockquote') { this.fokus(k); document.execCommand('outdent'); } return this.perintah(k, 'formatBlock', v); }
    if (n === 'huruf' && v) return this.perintah(k, 'fontName', v);
    /* ukuran dan "huruf situs": bungkus pilihan dengan tanda sementara, lalu ubah tanda itu */
    this.fokus(k); const i = this.isi(k); if (this.r.collapsed) { const b = this.dalam(k, 'p,h2,h3,h4,li,td,th,blockquote,pre'); if (!b) return; const a = document.createRange(); a.selectNodeContents(b); const s = getSelection(); s.removeAllRanges(); s.addRange(a); }
    document.execCommand('styleWithCSS', false, false); document.execCommand('fontSize', false, '7'); const sifat = n === 'huruf' ? 'fontFamily' : 'fontSize', T = $$('font[size="7"],span', i).filter(x => x.tagName === 'FONT' || /xxx-large/.test(x.style.fontSize)), awal = T[0], akhir = T[T.length - 1], baru = T.map(x => { const e = document.createElement('span'); if (x.style.cssText) e.style.cssText = x.style.cssText; e.style.fontSize = ''; if (n === 'ukuran' && v) e.style.fontSize = v + 'px'; while (x.firstChild) e.append(x.firstChild); $$('span', e).forEach(y => { y.style[sifat] = ''; }); x.replaceWith(e); return e; });
    if (awal && akhir) { const a = document.createRange(), s = getSelection(); a.setStartBefore(baru[0].firstChild || baru[0]); a.setEndAfter(baru[baru.length - 1].lastChild || baru[baru.length - 1]); s.removeAllRanges(); s.addRange(a); this.r = a.cloneRange(); } this.ubah(k);
  },
  /* tabel dan garis pemisah di dalam daftar ditaruh setelah daftarnya, supaya tidak meninggalkan butir kosong */
  sisip(k, h) { this.fokus(k); let l = /^<(table|hr)/.test(h) && this.dalam(k, 'li'); if (l) { const li = l; while (l.parentElement !== this.isi(k)) l = l.parentElement; const p = document.createElement('p'), a = document.createRange(); p.innerHTML = '<br>'; l.after(p); if (!li.textContent.trim()) li.remove(); if (!l.textContent.trim() && !$('img', l)) l.remove(); a.setStart(p, 0); this.r = a; this.fokus(k); } document.execCommand('insertHTML', false, h); this.ubah(k); },
  /* salin isi ke kolom formulir; tulisan lama tanpa format tetap teks biasa sampai benar-benar diubah */
  ubah(k) {
    const i = this.isi(k), t = $('textarea', k), kosong = !i.textContent.trim() && !$('img,table,hr', i); t.value = kosong ? '' : NASKAH + bersihNaskah(NASKAH + i.innerHTML + '</div>') + '</div>'; if (k.closest('#isi form[data-kirim]')) Router.kotor = true;
    const s = k.closest('.isian'); if (s.classList.contains('salah')) { s.classList.remove('salah'); $('.er', s).textContent = ''; } this.hitung(k); this.simpanan();
  },
  hitung(k) { const i = this.isi(k), t = i.innerText.trim(), n = t ? t.split(/\s+/).length : 0, p = $('textarea', k).value.length, m = +k.dataset.maks, h = $('.edt-k span', k); h.textContent = n.toLocaleString('id-ID') + ' kata' + (p > m * .8 ? ', terpakai ' + Math.round(p / m * 100) + '%' : ''); h.classList.toggle('er', p > m); i.classList.toggle('ksg', !t && !$('img,table,hr,li', i)); },
  /* tombol yang sedang berlaku menyala, seperti di Word */
  status(k) {
    const q = n => { try { return document.queryCommandState(n); } catch (e) { return false; } }; ['bold', 'italic', 'underline', 'strikeThrough', 'superscript', 'subscript', 'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull', 'insertUnorderedList', 'insertOrderedList'].forEach(n => { const b = $('[data-edt-a="' + n + '"]', k); if (b) { const on = q(n); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } });
    let n = this.r && this.r.startContainer; n = n && (n.nodeType === 1 ? n : n.parentElement); if (!n || !this.isi(k).contains(n)) return; const g = n.closest('blockquote,pre,h2,h3,h4'), s = c => $('[data-edt-pilih=' + c + ']', k); s('gaya').value = g && this.isi(k).contains(g) ? g.tagName.toLowerCase() : 'p';
    let f = '', u = ''; for (let x = n; x && x !== this.isi(k); x = x.parentElement) { if (!f && x.style.fontFamily) f = x.style.fontFamily.split(',')[0].replace(/["']/g, ''); if (!u && x.style.fontSize) u = String(parseInt(x.style.fontSize)); } s('huruf').value = f; if (s('huruf').selectedIndex < 0) s('huruf').value = ''; s('ukuran').value = u; if (s('ukuran').selectedIndex < 0) s('ukuran').value = '';
    const tb = this.dalam(k, 'td,th'), P = $('.edt-p', k); if (tb && P.dataset.p !== 'tabel' && !P.dataset.p) this.panel(k, 'tabel'); else if (!tb && P.dataset.p === 'tabel' && P.dataset.sel) this.tutupPanel(k);
  },
  tutupPanel(k) { const P = $('.edt-p', k); P.hidden = true; P.innerHTML = ''; delete P.dataset.p; delete P.dataset.sel; $$('[data-edt-a].buka', k).forEach(b => b.classList.remove('buka')); if (this.gbr) { this.gbr.classList.remove('dipilih'); this.gbr = null; } },
  panel(k, p) {
    const P = $('.edt-p', k); if (P.dataset.p === p && p !== 'foto') return this.tutupPanel(k); const g = this.gbr; this.tutupPanel(k); if (p === 'foto') this.gbr = g; P.dataset.p = p; P.hidden = false; const b = $('[data-edt-a="p:' + p + '"]', k); if (b) b.classList.add('buka');
    const warna = (d, a) => H`<div class="edt-w">${d.map(w => H`<button type="button" style="background:${w}" data-edt-${mentah(a)}="${w}" aria-label="Warna ${w}" title="${w}"></button>`)}</div><label class="edt-l">Warna lain <input type="color" value="${d[0]}" data-edt-lain="${a}"></label><button type="button" class="tbl k h" data-edt-${mentah(a)}="">Tanpa warna</button>`;
    const sel = this.dalam(k, 'td,th'); if (p === 'tabel' && sel) P.dataset.sel = 1;
    P.innerHTML = String(p === 'warna' ? warna(EDT_WARNA, 'warna') : p === 'sorot' ? warna(EDT_SOROT, 'sorot') : p === 'jarak' ? H`<span class="kecil">Jarak baris</span>${[['1.15', 'Rapat'], ['1.5', '1,5'], ['1.8', 'Longgar'], ['2', '2'], ['', 'Bawaan']].map(x => H`<button type="button" class="tbl k g" data-edt-jarak="${x[0]}">${x[1]}</button>`)}`
      : p === 'tautan' ? H`<label class="edt-l isi1">Alamat <input type="text" inputmode="url" placeholder="https://… atau #/katalog" value="${(this.dalam(k, 'a') || { getAttribute: () => '' }).getAttribute('href') || ''}" data-edt-url></label><button type="button" class="tbl k" data-edt-tautan="1">Pasang</button><button type="button" class="tbl k h" data-edt-tautan="0">Lepas tautan</button>`
        : p === 'foto' ? H`<span class="kecil">Lebar gambar</span>${[25, 50, 75, 100].map(w => H`<button type="button" class="tbl k g" data-edt-lebar="${w}">${w}%</button>`)}${[['left', 'align-left', 'kiri'], ['center', 'align-center', 'tengah'], ['right', 'align-right', 'kanan']].map(x => H`<button type="button" class="tbl k g" data-edt-letak="${x[0]}" aria-label="Gambar rata ${x[2]}" title="Rata ${x[2]}">${ikon(x[1], 's')}</button>`)}<label class="edt-l isi1">Keterangan <input type="text" maxlength="200" value="${this.gbr.alt}" placeholder="Isi gambar, untuk pembaca layar" data-edt-alt></label><button type="button" class="tbl k rg" data-edt-letak="hapus">Hapus gambar</button>`
          : sel ? H`<span class="kecil">Tabel</span>${[['b+', 'Tambah baris'], ['b-', 'Hapus baris'], ['k+', 'Tambah kolom'], ['k-', 'Hapus kolom'], ['x', 'Hapus tabel']].map(x => H`<button type="button" class="tbl k ${x[0] === 'x' ? 'rg' : 'g'}" data-edt-tabel="${x[0]}">${x[1]}</button>`)}`
            : H`<label class="edt-l">Baris <input type="number" min="1" max="30" value="3" data-edt-b></label><label class="edt-l">Kolom <input type="number" min="1" max="8" value="3" data-edt-c></label><button type="button" class="tbl k" data-edt-tabel="buat">Buat tabel</button>`);
    const f = $('[data-edt-url],[data-edt-b]', P); if (f && !sel) f.focus();
  },
  layar(k, on) { k.classList.toggle('penuh', on); document.body.classList.toggle('edt-buka', on); const b = $('[data-edt-a=layar]', k); b.innerHTML = String(ikon(on ? 'minimize-2' : 'maximize', 's')); b.title = on ? 'Keluar dari layar penuh' : 'Layar penuh'; b.setAttribute('aria-label', b.title); this.isi(k).focus({ preventScroll: true }); },
  tabel(k, a) {
    if (a === 'buat') { const P = $('.edt-p', k), n = (s, m) => Math.min(m, Math.max(1, parseInt($(s, P).value) || 3)), b = n('[data-edt-b]', 30), c = n('[data-edt-c]', 8); this.tutupPanel(k); return this.sisip(k, '<table><tbody>' + Array(b).fill(0).map((x, i) => '<tr>' + (i ? '<td><br></td>' : '<th><br></th>').repeat(c) + '</tr>').join('') + '</tbody></table><p><br></p>'); }
    const s = this.dalam(k, 'td,th'); if (!s) return; const tr = s.parentElement, t = s.closest('table'), i = s.cellIndex, B = [...t.rows]; let ke = s;
    if (a === 'b+') { const r = document.createElement('tr'); [...tr.cells].forEach(() => { const d = document.createElement('td'); d.innerHTML = '<br>'; r.append(d); }); tr.after(r); if (tr.parentElement.tagName === 'THEAD') (t.tBodies[0] || t).prepend(r); ke = r.cells[i] || r.cells[0]; }
    else if (a === 'k+') { B.forEach(r => { const c = r.cells[Math.min(i, r.cells.length - 1)], d = document.createElement(c ? c.tagName : 'td'); d.innerHTML = '<br>'; if (c) c.after(d); else r.append(d); }); ke = tr.cells[i + 1] || s; }
    else if (a === 'x' || (a === 'b-' && B.length < 2) || (a === 'k-' && tr.cells.length < 2)) { const p = document.createElement('p'); p.innerHTML = '<br>'; t.replaceWith(p); ke = p; }
    else if (a === 'b-') { const n = B[tr.rowIndex + 1] || B[tr.rowIndex - 1]; tr.remove(); ke = n.cells[Math.min(i, n.cells.length - 1)]; } else { B.forEach(r => { if (r.cells[i]) r.cells[i].remove(); }); ke = tr.cells[Math.max(0, i - 1)]; }
    const r = document.createRange(); r.selectNodeContents(ke); r.collapse(true); this.r = r; this.k = k; this.fokus(k); this.ubah(k);
  },
  async unggah(k, F) {
    const s = $('.edt-s', k); for (const f of F) {
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast('Gambar harus JPG, PNG, atau WebP.', 'er'); continue; } s.textContent = 'Mengunggah gambar…'; k.dataset.unggah = 1;
      try { let b = f; if (f.size > 250000 || f.type === 'image/webp') { const x = await kecilkan(f, 1280); if (x && x.size < f.size) b = x; } if (b.size > 5242880) throw new ApiError('VALIDATION', 'Gambar lebih dari 5 MB.'); const b64 = await new Promise((ok, g) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = g; r.readAsDataURL(b); }), d = await T('berkas.unggah', { untuk: 'gambar', berkas: { nama: f.name || 'gambar.jpg', b64 } }, { dampak: /^x/, diam: true }); if (!k.isConnected) return; this.sisip(k, '<p><img data-g="' + esc(d.id) + '" src="' + esc(d.url) + '" alt="" style="width:100%"></p><p><br></p>'); }
      catch (e) { tampilGalat(e); } finally { s.textContent = ''; delete k.dataset.unggah; }
    }
  },
  tempel(k, e) {
    const c = e.clipboardData; if (!c) return; const F = [...c.files].filter(f => /^image\//.test(f.type)), h = c.getData('text/html'), t = c.getData('text/plain'); e.preventDefault(); if (F.length && !t.trim()) return this.unggah(k, F);
    /* dari Word dan situs lain: hanya format yang dikenal yang dibawa, gambar dari luar dilepas supaya tidak hilang belakangan */
    if (h) { const x = bersihNaskah(NASKAH + rapikanWord(h) + '</div>', 'tempel'); if (x) return this.sisip(k, x); } if (!t) return; const L = t.replace(/\r/g, '').split('\n'); if (L.length > 1 && !this.dalam(k, 'pre')) this.sisip(k, L.filter((y, i) => y.trim() || (L[i - 1] || '').trim()).map(y => '<p>' + (esc(y) || '<br>') + '</p>').join('')); else { this.fokus(k); document.execCommand('insertText', false, t); this.ubah(k); }
  }
};
document.addEventListener('selectionchange', debounce(() => Edt.simpanan(), 40));
/* tombol tidak merebut kursor dari naskah */
document.addEventListener('mousedown', e => { const b = e.target.closest('.edt-a button,.edt-p button'); if (b) { e.preventDefault(); Edt.simpanan(); } });
document.addEventListener('click', e => {
  const k = Edt.dari(e.target); if (!k) return; const b = e.target.closest('button'), g = e.target.closest('.edt-i img'), a = e.target.closest('.edt-i a'); if (a) e.preventDefault(); if (g) { Edt.tutupPanel(k); Edt.gbr = g; g.classList.add('dipilih'); return Edt.panel(k, 'foto'); }
  if (!b) { if (e.target.closest('.edt-i') && $('.edt-p', k).dataset.p === 'foto') Edt.tutupPanel(k); return; } const d = b.dataset; if (Edt.k !== k) Edt.r = null;
  if (d.edtA) return Edt.lakukan(k, d.edtA); if (d.edtTabel) return Edt.tabel(k, d.edtTabel);
  if (d.edtWarna !== undefined) { Edt.warna(k, 'foreColor', d.edtWarna); return Edt.tutupPanel(k); } if (d.edtSorot !== undefined) { Edt.warna(k, 'hiliteColor', d.edtSorot); return Edt.tutupPanel(k); }
  if (d.edtJarak !== undefined) { Edt.fokus(k); Edt.blok(k).forEach(x => { x.style.lineHeight = d.edtJarak; }); Edt.ubah(k); return Edt.tutupPanel(k); } if (d.edtTautan) return Edt.tautan(k, d.edtTautan === '1');
  if (Edt.gbr && (d.edtLebar || d.edtLetak)) { const x = Edt.gbr; if (d.edtLebar) x.style.width = d.edtLebar + '%'; else if (d.edtLetak === 'hapus') { x.remove(); Edt.tutupPanel(k); } else { const p = x.closest('p,td,th,li,h2,h3,h4') || x; if (p === x) { const w = document.createElement('p'); x.replaceWith(w); w.append(x); w.style.textAlign = d.edtLetak; } else p.style.textAlign = d.edtLetak; } Edt.ubah(k); }
});
/* warna: "tanpa warna" membuang warna dari pilihan, bukan mengecatnya hitam (supaya tetap terbaca di tampilan gelap) */
Edt.warna = function (k, n, v) { if (v) return this.perintah(k, n, v); this.perintah(k, n, 'rgb(1, 2, 3)'); $$('*', this.isi(k)).forEach(x => { if (n === 'foreColor' && x.style.color === 'rgb(1, 2, 3)') x.style.color = ''; if (n !== 'foreColor' && x.style.backgroundColor === 'rgb(1, 2, 3)') x.style.backgroundColor = ''; }); this.ubah(k); };
Edt.tautan = function (k, pasang) {
  let u = $('[data-edt-url]', k).value.trim(); if (!pasang) { const a = this.dalam(k, 'a'); if (a) { const r = document.createRange(); r.selectNodeContents(a); this.r = r; } this.perintah(k, 'unlink'); return this.tutupPanel(k); }
  if (u && !/^(https?:|mailto:|tel:|#\/)/i.test(u)) u = 'https://' + u; if (!/^(https?:\/\/[^\s"'<>]+\.[^\s"'<>]+|mailto:\S+@\S+|tel:[\d+ -]+|#\/[\w/?=&%.-]*)$/i.test(u)) return toast('Alamat tautan belum benar. Contoh: https://pakdhoif.id', 'er');
  this.fokus(k); const ada = this.dalam(k, 'a'); if (ada) { ada.setAttribute('href', u); this.ubah(k); } else if (this.r.collapsed) this.sisip(k, '<a href="' + esc(u) + '">' + esc(u) + '</a>&nbsp;'); else this.perintah(k, 'createLink', u); this.tutupPanel(k);
};
document.addEventListener('change', e => { const k = Edt.dari(e.target), d = e.target.dataset; if (!k) return; if (d.edtPilih) { if (Edt.k !== k) Edt.r = null; Edt.pilih(k, d.edtPilih, e.target.value); } else if (d.edtLain) { Edt.warna(k, d.edtLain === 'warna' ? 'foreColor' : 'hiliteColor', e.target.value); Edt.tutupPanel(k); } else if (e.target.type === 'file') { Edt.unggah(k, [...e.target.files]); e.target.value = ''; } else if (d.edtAlt !== undefined && Edt.gbr) { Edt.gbr.alt = e.target.value; Edt.ubah(k); } });
document.addEventListener('input', e => { const i = e.target.closest && e.target.closest('.edt-i'); if (i) { if (i.firstChild && i.firstChild.nodeType === 3) { document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('formatBlock', false, 'p'); } Edt.ubah(Edt.dari(i)); } });
document.addEventListener('paste', e => { const i = e.target.closest && e.target.closest('.edt-i'); if (i) Edt.tempel(Edt.dari(i), e); });
document.addEventListener('drop', e => { const i = e.target.closest && e.target.closest('.edt-i'); if (i && e.dataTransfer.files.length) { e.preventDefault(); Edt.k = Edt.dari(i); Edt.unggah(Edt.k, [...e.dataTransfer.files]); } });
document.addEventListener('focusin', e => { const i = e.target.closest && e.target.closest('.edt-i'); if (i) { document.execCommand('defaultParagraphSeparator', false, 'p'); Edt.hitung(Edt.dari(i)); } });
document.addEventListener('keydown', e => {
  const k = Edt.dari(e.target); if (!k) return; if (e.key === 'Escape') { if (!$('.edt-p', k).hidden) { e.preventDefault(); Edt.tutupPanel(k); Edt.fokus(k); } else if (k.classList.contains('penuh')) { e.preventDefault(); Edt.layar(k, false); } return; }
  if (e.key === 'Enter' && e.target.closest('.edt-p input')) { e.preventDefault(); const b = $('.edt-p .tbl:not(.h):not(.g)', k); if (b) b.click(); return; }
  if (e.key === 'Tab' && e.target.closest('.edt-i')) { const s = Edt.dalam(k, 'td,th'); if (s) { const C = [...s.closest('table').querySelectorAll('td,th')], n = C[C.indexOf(s) + (e.shiftKey ? -1 : 1)]; e.preventDefault(); if (n) { const r = document.createRange(); r.selectNodeContents(n); r.collapse(true); Edt.r = r; Edt.fokus(k); } else if (!e.shiftKey) Edt.tabel(k, 'b+'); } else if (Edt.dalam(k, 'li')) { e.preventDefault(); Edt.lakukan(k, e.shiftKey ? 'menjorok-' : 'menjorok+'); } }
});
/* layar penuh ditutup sendiri bila dialog atau halamannya ditinggalkan */
addEventListener('hashchange', () => document.body.classList.remove('edt-buka'));
