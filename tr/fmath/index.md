---
layout: product
slug: fmath
locale: tr
---

<p class="product-lead">fmath, fcode için kesin matematik ve biçimsel doğrulama eklentisidir. Kesin aritmetik, sayısal denetim ve biçimsel kanıt defterinde ayrı durur.</p>

## Kesin matematik ve karşı örnek

Rasgele duyarlıklı tam sayılar, rasyonel sayılar ve ifadeler kayan nokta kullanmadan hesaplanır. Rasyonel fonksiyon özdeşlikleri çapraz çarpımla kanıtlanır ya da deterministik bir karşı örnek bulunur. Matris, istatistik ve rasyonel aralık sınırları küçük iddiaları denetlemeye yardım eder. `sin` ve `sqrt` gibi fonksiyonlar, SymPy AST köprüsünü açmadıkça `unknown` kalır. v0.1.0 sınırı: `Interval::pow_u32`, sıfırı kesen bir aralığın çift kuvvetinde negatif alt sınır bırakabilir.

## Kanıt durumları ve Lean 4

SQLite kanıt defteri `unverified`, `checked_numeric`, `smt_unsat`, `qed_formal` ve `refuted` durumlarını ayrı tutar. `qed_formal` için fail-closed kapıdan geçen kayıtlı bir Lean 4 denemesi gerekir: `sorry` ya da `admit` yok, en az bir adlandırılmış theorem ya da lemma var, yalnız izinli aksiyomlar (`propext`, `Classical.choice`, `Quot.sound`) kullanılıyor ve derleme zamanı çalıştırma yapıları yok. Z3 `sat` modeli kanıt değil, karşı örnektir.

## MCP sunucusu ve fcode paketi

Paket `/math` ve `/prove` kiplerini ve dört panel ekler: `proof_status_badge`, `proof_goals`, `claim_ledger` ve `qed_actions`. Stdio MCP sunucusu `eval_exact`, `check_equivalence`, `lean_check_proof`, `smt_check`, `export_proof_report` ve `panel_snapshot` dahil 11 şema kilitli araç sunar. <a href="https://trackmcp.com/tool/ftooling--fmath" target="_blank" rel="noopener noreferrer">TrackMCP</a> dizininde listelenir.

## Kurulum

v0.1.0 sürümü Linux `fmath` ve `fmath-mcp` programlarını, `fmath-plugin` arşivini ve `SHA256SUMS.txt` dosyasını içerir. Diğer platformlar Rust 1.90+ (edition 2024) ile kaynaktan derlenir. Paketi açmadan önce `fmath` ve `fmath-mcp` programlarını `PATH` içine koy; eklenti yüklemesi <a href="https://ftooling.dev/fcode/tr/extensions" target="_self">fcode eklenti rehberinde</a>. Kaynak kod <a href="https://github.com/ftooling/fmath" target="_blank" rel="noopener noreferrer">GitHub</a> üzerinde; sağlama toplamları <a href="https://github.com/ftooling/fmath/releases/download/v0.1.0/SHA256SUMS.txt" target="_blank" rel="noopener noreferrer">burada</a>.
