# Daily Reading — source acquisition contract

Đối chiếu source ngày 11/10/2026. Đây là reference về source capture/browser article storage, không phải release checklist hoặc plan active. Durable enrichment jobs/runtime/stream/reuse/metrics nằm trong [operations guide](ai-runtime-daily-reading-operations.md); [BYOK contract](ai-runtime-byok.md) sở hữu credentials/task routing. Remaining verification thuộc master/coverage ở docs index.

## Article-first flow

```text
discover → extract → validate/rerank → persist source article → readable
                                           → optional AI enrichment jobs
```

Article acquisition success khác AI enrichment success. Missing/disabled key, quota, invalid provider response hoặc failed module không được hide/invalidate article đã captured. Captured Chinese article immutable; AI enrichments không rewrite source text.

## Manual fetch và prompt agent ngoài

[Manual fetch card](../../src/features/daily-reading/components/DailyReadingManualFetchCard.tsx) cho phép người dùng chủ động lấy bài theo 3 cách (tìm từ nguồn báo chí đã review, trích xuất từ đường dẫn bài báo qua `/api/daily-reading/capture-url`, hoặc dán trực tiếp văn bản tiếng Trung) — không chạy nền theo lịch tự động và không tự động dịch sau khi lưu.

[Agent prompt & JSON import](../../src/features/daily-reading/model/daily-reading-agent-prompt.ts) và [bảng Dịch & Từ vựng](../../src/features/daily-reading/components/DailyReadingLearningSupportPanel.tsx) dựng prompt kèm nguyên văn + `paragraphId` + schema JSON chuẩn của app để người dùng copy cho agent ngoài xử lý, sau đó dán JSON kết quả để validate theo Zod và lưu trực tiếp vào bài đọc. Settings (`2.2.0`) lưu mẫu prompt, trình độ HSK mục tiêu, số lượng từ vựng và tiêu chí tìm bài thủ công. Internal quality/bounds vẫn app-owned; settings không mở publisher allowlist hoặc bypass quality validation.

## Discovery/extraction

[Source server](../../src/features/daily-reading/source/daily-reading-source.server.ts) dùng reviewed RSS/listing sources và bounded GDELT discovery. Metadata ranking không phải final selection authority: extract nhiều candidates rồi rerank validated body.

Extraction priority giữ source-specific precedence:

```text
JSON-LD articleBody
→ itemprop=articleBody
→ semantic article
→ reviewed content containers
→ main
→ generic paragraph fallback
```

Parser giữ cleaned paragraph boundaries. Validation xét extraction confidence, Chinese density, paragraph coherence, title/body consistency, freshness/preferred length, truncation/date evidence. Early candidate batch fail thì thử bounded later batches; không coi first eight failures là không có bài.

## Persistence và legacy compatibility

[Client capture](../../src/features/daily-reading/services/daily-reading.client.ts) nhận validated result, [lưu article](../../src/features/daily-reading/local/daily-reading-storage.client.ts) và chỉ sau đó record capture success/telemetry, optionally enqueue enrichment. Telemetry failure không roll article back. Storage read/write failure phải giữ actual failure, không báo capture success từ RAM.

Current captures có `source-captured` provenance. Dedup dùng article ID, canonical source URL/content fingerprint. Legacy migration additive khi current storage absent; giữ legacy storage cho recovery và label `legacy-adapted`, không giả source-captured. Không remove V1 read/migration support khi chưa có recovery proof.

Article/settings/capture ledger vẫn browser-local; enrichment jobs, runtime metadata và validated results có server persistence qua [job service](../../src/features/daily-reading/enrichment/daily-reading-enrichment-jobs.server.ts) và existing migrations. Do đó không mô tả toàn feature là “không có Supabase schema”. Server jobs tiếp tục sau page leave; source capture scheduler vẫn browser-owned. Article text không trở thành hosted article library chỉ vì job metadata được lưu server.

## Pinyin và enrichment evidence

Current article contract không persist Pinyin. Title/paragraph/vocabulary display derive từ contextual-pronunciation và Reader settings, không dùng auto-generated pronunciation như source of truth. Legacy Pinyin/review fields không copy vào current article contract.

Independent translation/vocabulary/grammar/questions modules giữ ready siblings khi một module fail. Shared personal BYOK runtime resolve task/key/model; assigned tasks không fallback sang app-wide provider key. Translation giữ source paragraph IDs/order; vocabulary phải có trong source; grammar evidence match sentence; question evidence trỏ valid source paragraph/phrase và required question coverage.

Progressive translation, terminal reconciliation, request signatures/reuse và live operations procedure có một owner ở operations guide; không duplicate implementation/release queue ở đây.

## Verification boundary

Existing schema/migration/settings/policy/source/capture/storage/scheduler/enrichment và route/i18n tests là owner proof. Browser acceptance cần capture không key, catch-up/multi-tab, partial enrichment/retry, Add-Key, Pinyin/reload/offline interruption và responsive/focus states theo current coverage. Local controlled pass không chứng minh live publishers/providers/physical devices.

[Master](../refactors/feature-quality-audit-enhancement-2026-10-04.md) và [coverage](../testing/frontend-flow-coverage.md) giữ remaining acceptance/actual commands. Production migration/deploy vẫn theo risk confirmation, không tự chạy từ runbook.
