# Frontend user-flow coverage

Đối chiếu source và CI ngày 11/10/2026; receipts thực thi đến 10/10/2026. [Master plan](../refactors/feature-quality-audit-enhancement-2026-10-04.md) là queue duy nhất: PDF deferred, 31 nhóm còn active và whole-feature audit PARTIAL. Coverage ghi executable owners và proof boundaries, không tạo một plan khác.

## CI và local verification

Source of truth: [CI workflow](../../.github/workflows/ci.yml), [package scripts](../../package.json), [Vitest config](../../vitest.config.ts), [Playwright config](../../playwright.config.ts).

| Trigger / scope                              | Checks                                                                                                                                                    |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Commit                                       | Existing staged-only Oxfmt/Oxlint; không full test suite.                                                                                                 |
| Guidance-only PR or push                     | Install, format, guidance contracts và tooling regression tests.                                                                                          |
| Mapped code in PRs or pushes                 | Full static contract/type checks; Vitest related graph hoặc full Node nếu broad/deleted paths; owner/consumer map chọn mounted fixtures và product cases. |
| Runtime-loaded fixtures                      | Explicit map trong workflow, vì Vite URL imports không thuộc Vitest static graph. Mounted job riêng, không cần Supabase.                                  |
| Shared/auth/schema/dependency/unmapped paths | Conservative full Node/browser/product path; không silently mất consumer coverage.                                                                        |
| Ready PR đổi đúng breakpoint toolbar Reader  | Full static checks, Vitest related, mounted `Reading.browser.test.ts`, production build và production audit.                                              |
| High-risk ready PR, pipeline change, manual  | Full Node, mounted fixtures và product/SQL suite cùng static checks, production build và audit.                                                           |
| Local merge/release                          | `npm run check`; required mounted/SQL/product/coverage/corpus proof theo contract của slice. Performance profiling chạy manual khi cần.                   |

Job changes chọn diff base/outputs và ghi selected verification vào workflow summary. Verify và product E2E chạy độc lập sau selection; CI không chạy mounted browser fixtures. Product job build production app; verify build khi product job không build. E2E dùng isolated local Supabase và existing seed/SQL fixtures. Suite có một CI retry, 12-minute suite timeout; E2E job 20 phút bao gồm setup/build. Không giảm assertions/case deadlines để xanh.

All jobs check out the event SHA. For a PR, the selector verifies the parents
of GitHub's merge snapshot against the event's base and head. A draft
`synchronize` uses the delta from `before` when that SHA is between the tested
base and PR head. Initial and reopened drafts use the whole PR diff. An absent
or unusable `before`, a rebase or an advanced base also uses the whole PR diff.
CI runs the full suites if it cannot establish the merge snapshot's ancestry.

Ready PRs always use the whole PR diff. Mapped owners select the union of
affected mounted fixtures and product cases across the PR. Those product cases
serve as pre-merge smoke coverage for the flows they exercise. For example, the
Notes cases cover requests to the lesson annotations API. Any product run also
checks the local database contracts. Shared Notes hooks select fixtures for
their actual Home, Notes and Reader consumers.

Authentication, shared learning state, local persistence owners, shared UI components
and contracts, API routes without mapped product cases, pipeline changes,
dependency changes, deleted code and unmapped owners retain full coverage
before merge. The broad HanziHome/HSK map is a fallback for draft and push
feedback. App stylesheets use all mounted fixtures. The toolbar breakpoint
pilot uses the mounted textbook test at 1279px and 1280px when the diff changes
only that breakpoint line. Use manual dispatch for full regression before a
major release. Title and description edits leave CI untouched.

Jobs install locked dependencies independently with the npm package cache and
`npm ci --prefer-offline`. Mounted and product tests use Chromium Headless Shell
with Playwright's system dependencies.

Base retargeting alone also does not rerun CI. This relies on `main` protection
requiring an up-to-date branch and a successful PR-triggered `CI gate`, including
admins. When `main` is an ancestor of the tested head, their merge tree is the
same source tree already tested. If it is not, strict protection blocks merge
until the head is updated. That commit triggers verification of the new merge tree.
This policy does not establish safe integration for loosely protected branches.

Draft validation reports `CI draft`. A ready PR targeting `main` reports the
required `CI gate`. A push to `main` reports `CI production`, and other runs
report `CI validation`. Each aggregate requires all selected jobs to pass.
Manual dispatches use a separate concurrency group from pushes.

Production uses the post-merge result for the deployment's exact commit.
Activation and rollback are part of the [release workflow](../agent/solo-ai-engineering-workflow.md#production-deployment-check).

`scripts/check-ci-workflow.test.mjs` executes the workflow's inline selector and
aggregate gate. Real temporary Git histories cover incremental draft updates,
integration-base changes and rewritten history; regression cases also protect
mounted consumer selection, metadata event exclusion, exact-source checkouts and
selected-suite failures. The local harness does not prove GitHub merge eligibility;
remote acceptance must check the PR merge state after a title/body edit.
These run with the existing tooling tests, without browsers or a database.

Retry-recovered product tests fail CI via `failOnFlakyTests`; retained traces
remain available for diagnosis. The list reporter records each case's duration,
and web-server output exposes the production build. Fresh hosted runners apply
the canonical migrations and seed during Supabase startup, without a second
reset. CI excludes unused Studio, image proxy, analytics, pooler, metadata,
Edge Runtime and Mailpit services. Database, Auth, REST, Storage and Realtime
remain active. E2E signs in with pre-confirmed password accounts, so Mailpit can
stay off in CI and avoid binding port `54324` (the container may appear as
`supabase_inbucket_*` in logs). If E2E adds email delivery tests such as magic
links or password resets, enable Mailpit on a dedicated CI port for those tests.
The E2E job uses the CLI's supported `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io`
override for both startup and SQL tests, preserving the original image names and
versions. This avoids the ECR mirror's observed rate-limit backoffs. The explicit
override uses one registry instead of the CLI's default fallback chain; a pull
failure must remain visible. See the [version-matched CLI resolver](https://github.com/supabase/cli/blob/v2.119.0/apps/cli/src/command-internal/docker-registry.ts).
The service worker cases allow workers: one opens a visited lesson with the
network off and signs out, another upgrades from the legacy worker on the same
origin. Other product cases block worker registration and keep isolated contexts
in the same fixture lane.

Product assertions exercise the actual owner: the guest Daily Reading case
opens the published static document, waits for resolved guest UI and marks it
complete locally without any `/api/daily-reading/state` request. The Learning
Loop conflict case requires HTTP 409 and `LEARNING_LOOP_CONFLICT`, in addition to
the visible error, so unrelated network or authorization failures cannot pass it.
Dictionary write checks send generated-contract-valid table/RPC payloads and
require HTTP 403 / PostgreSQL `42501`; an invalid RPC signature cannot masquerade
as a permission-denial pass.

The strengthened RPC check exposed inherited direct `anon`/`authenticated`
EXECUTE grants in a fresh CI database. The [targeted ACL migration](../../supabase/migrations/20261024124241_restrict_legacy_vocabulary_cache_execution.sql)
revokes only this writer from browser roles and keeps `service_role`; it changes
no function signature, generated data contract or existing row. The [transactional SQL regression](../../supabase/tests/dictionary_write_permissions.test.sql)
checks effective grants, a valid denied browser call and successful trusted
legacy/canonical cache writes, then rolls back its fixtures. CI applies the
migration only to its isolated local stack. Production ACLs and migration drift
remain unverified; production application requires separate authorization.
Discarding the CI stack rolls back the isolated run. Trusted access can be
forward-fixed by restoring the exact `service_role` EXECUTE grant; browser
EXECUTE must not be regranted to make a failing test pass.

Guidance check dùng Prettier hiện có để kiểm tra YAML, root routing, tên skill,
npm commands và local Markdown file targets; không fetch links hoặc benchmark
agent. Chạy khi docs/skills/metadata, workflow hoặc package scripts đổi, có file
bị xóa, hoặc manual full run. Xóa riêng docs/skills không kéo full Node; xóa app
source vẫn giữ conservative Node fallback. Global skills mức máy không nằm
trong checkout/CI và cần kiểm chứng riêng khi cập nhật.

Không dùng duration hoặc loaded-file coverage thay feature acceptance. Performance profiling chạy manual theo [performance evidence](../architecture/frontend-structure.md#9-performance-evidence).

## Required proof by change type

Đây là checklist canonical dùng cho test review và feature verification. Chọn các row bị ảnh hưởng; test placement và independent expected outputs theo [responsibility/test boundaries](../architecture/frontend-structure.md#8-responsibility-and-test-boundaries).

| Surface / change   | Minimum proof                                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Catalog/library    | Pending, error + retry, true empty, summary-only payload.                                                                                   |
| Lesson selection   | Selected ID in query key, one detail payload, missing lesson.                                                                               |
| Query              | First pending render, error vs empty, retry, all cache-key variables, stale/refetch behavior.                                               |
| Mapper/renderer    | Representative exact source shape, sparse fields, unmapped shape fallback, no hidden available data.                                        |
| Form/dialog        | Adapter-derived initial values, validation, dirty/reset/cancel, submit disabled/pending/error.                                              |
| Cover edit         | Editor role required, invalid payload, stale `expectedUpdatedAt` conflict, only the edited row changes.                                     |
| Shipped content    | `npm run content:check`: every id of the base still names the same content, new lines get new ids.                                          |
| Saved answers      | Newest attempt per item, waiting answers without a network, blank or repeated answers not sent, switch off starts blank, text stays hidden. |
| Route/RPC          | Invalid payload, no session, wrong owner/parent, valid owner/success, conflict/stale update.                                                |
| Query invalidation | Smallest resource plus dependent lesson/catalog only.                                                                                       |
| Import             | Count/identity reconciliation, duplicates, orphans, unmapped fields.                                                                        |
| Migration          | Existing-row safety, nullability, RLS/policies/grants/RPC and generated-type drift under [Supabase instructions](../../supabase/AGENTS.md). |
| Responsive overlay | Focus, keyboard, scroll lock, nested layer and overflow checks from [UI verification](../ui/ui-verification.md).                            |

## Mounted test owners

Các test opt-in dùng Chromium harness hiện hữu. Normal `test:run` có thể skip chúng; bắt buộc kiểm tra actual selected file/case count, không báo skipped là pass. Flags/files bên dưới là map hiện tại, không phải shell command tự chạy tất cả trên mọi edit.

| Feature                   | Existing files                                                                                                                                 | Opt-in flag                         |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Notes                     | [NoteEditor](../../src/features/notes/hooks/NoteEditor.browser.test.ts), [NoteOwner](../../src/features/notes/hooks/NoteOwner.browser.test.ts) | `NOTES_BROWSER_TEST=1`              |
| PDF, retained regression  | [Annotations](../../src/features/reading/pdf/PdfAnnotations.browser.test.ts)                                                                   | `PDF_BROWSER_TEST=1`                |
| TTS preview               | [Preview](../../src/features/hanzihome/tts/TtsAudioPreview.browser.test.ts)                                                                    | `TTS_BROWSER_TEST=1`                |
| Recording                 | [ShadowingRecorder](../../src/features/reading/hooks/ShadowingRecorder.browser.test.ts)                                                        | `RECORDER_BROWSER_TEST=1`           |
| Reading sources           | [Reading](../../src/features/reading/workspaces/Reading.browser.test.ts)                                                                       | `READER_BROWSER_TEST=1`             |
| Reader runtime            | [Reader](../../src/features/reader/runtime/Reader.browser.test.ts)                                                                             | `READER_BROWSER_TEST=1`             |
| Home/Search/font          | [Dashboard](../../src/features/home/HomeDashboard.browser.test.ts)                                                                             | `HOME_BROWSER_TEST=1`               |
| Lesson/linked annotations | [Annotations](../../src/features/hanzihome/annotations/LessonAnnotations.browser.test.ts)                                                      | `LESSON_ANNOTATIONS_BROWSER_TEST=1` |
| AI streaming              | [Conversation](../../src/features/hanzihome/ai-conversation/AiConversation.browser.test.ts)                                                    | `AI_CONVERSATION_BROWSER_TEST=1`    |

Ví dụ targeted command đã có trong repository:

```bash
RECORDER_BROWSER_TEST=1 npm run test:run -- src/features/reading/hooks/ShadowingRecorder.browser.test.ts
npm run format:check
```

Mounted browser fixtures chỉ chạy local, theo yêu cầu, bằng cách bật flag tương ứng; CI và `npm run check` không chạy chúng. Không yêu cầu mở external browser cho docs-only hoặc routine app edit; browser automation và seed/live targets phải giữ đúng authorization.

## Product/DB proof và boundary

[Product suite](../../e2e/hanzihome.spec.ts) đi qua production app, local auth/API/DB và browser, gồm Search, learning/review conflicts, Notes two-tab/linked owner, Reader explicit completion, guest Daily Reading, PDF regressions, đường học online, đáp án cũ hiện lại (cả câu làm lúc mất mạng), mở lại bài đã học khi không có mạng và thay service worker cũ. [Seed](../../scripts/e2e/seed-fixtures.mjs) chỉ dùng isolated test accounts/database đã xác định.

[SQL fixtures](../../supabase/tests) kiểm chứng Notes/linked annotation/PDF CAS, expand compatibility, AI routing RLS và auth session constraints. Local enforce pass không cho phép tự apply production enforce; PDF-specific remaining work deferred, existing regressions vẫn giữ.

Bản Học ngoại tuyến cũ (tải trước giáo trình, trang `/offline`) đã được gỡ khỏi
source. [Service worker](../../public/sw.js) hiện tại chỉ giữ những gì người học
đã mở: trang học và trang chủ, file các trang đó cần, audio bài học đã phát. Có
mạng thì máy chủ luôn trả lời; bản lưu chỉ thay thế khi không kết nối được hoặc
máy chủ im lặng quá 3 giây. Chỉ lưu trang mà máy chủ render không kèm dữ liệu
người học, và trang đăng nhập hiện ra là lúc xóa các trang đã lưu. Mọi cache đều
mang tiền tố mà worker tự gỡ trước đó xóa, nên revert thay đổi này là đủ để dọn máy
người học.

[Test của worker](../../src/components/layout/runtime/service-worker.test.ts) chạy
đúng file phát hành và kiểm tra lưu/bỏ qua, chọn nguồn trang, byte range của audio
và giới hạn dung lượng. Product suite mở lại bài khi tắt mạng rồi đăng xuất, và
nâng cấp từ worker cũ đang giữ tab trên cùng origin, gồm cache PDF còn đọc được.
Production và trình duyệt trên thiết bị thật cần bằng chứng rollout riêng.

## Flow matrix — proof cần ở đúng owner

| Flow                            | Existing proof                                                                                                                                                                                                                                                                                                                | Remaining boundary                                                                           |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Auth                            | Callback/confirm/URL tests, local Supabase product owner transitions/SQL, expired session that cannot be renewed.                                                                                                                                                                                                             | OAuth/live/device/production eviction.                                                       |
| Home/Library                    | Actual Query/API/UI pending/error/retry/empty/cache, summaries/selected-resource/27 Home cases.                                                                                                                                                                                                                               | Remaining admin/forms/healthy copy/live roles.                                               |
| Lesson/content                  | Static JSON schema/adapter, renderer, Studio-only lesson routes (unknown id → 404), converted-course search, content ids against the base branch.                                                                                                                                                                             | Sparse renderer families; cover edit form, role and concurrency flow.                        |
| Notes                           | Real SDK/provider/services/IDB/Lexical, CAS two tabs, per-owner title/draft/direct URL, 25-row UI, create/import/metadata/folder navigation; native V2 downloads/mobile focus.                                                                                                                                                | Production enforcement, remaining devices/partial import/cursor/concurrent snapshots.        |
| Vocabulary store/lookup         | Pure merge/search/pagination rules, SQL↔TypeScript word-key parity fixtures, linking content to the store, words and ids of the converted courses, a learner's own, edited and saved words over lessons, lists and search, reuse list and lesson links; product case: list, word page, word sheet, add, edit and save a word. | Reuse marker and lesson meanings in the lookup drawer; two devices editing one word at once. |
| Reader/annotations              | Runtime selectors, actual ruby/selection/review/tooltip/annotation wiring; linked Notes CAS and expected-owner product requests.                                                                                                                                                                                              | All corpus/reload/storage failure/physical audio.                                            |
| Translation/Dictation/Listening | Actual source transitions/errors/retry, pure grading/payloads, recording start capture/cleanup và controlled countdown/media.                                                                                                                                                                                                 | Whole source matrix/live microphone/provider/hotkeys.                                        |
| Saved answers                   | Queue, owner, refusal and retry rules, newest attempt per item, rounds and unsaved text, ids of what is answered in all 12 books; product case: exercise, translation and dictation return after a reload, one answer given without a network.                                                                                | Exam hub in the product suite, two devices at once, full storage on a phone.                 |
| Nghe thụ động                   | Catalogue and timed lines from lesson JSON, queue rules, player on a browser-like audio element (errors, timer, tabs, keys), joined word clips, playlist merge; product case.                                                                                                                                                 | Screen-off playback and headset keys on real devices, Safari.                                |
| AI/BYOK                         | API/NDJSON completed-body isolation/stop/retry/abort và secret/task-routing boundaries.                                                                                                                                                                                                                                       | History/settings/session/live provider và remaining HTML artifact lifecycle.                 |
| Offline                         | Worker storage/eviction/range/silent-server rules, save trigger, network-off lesson and app start, reload once back, sign-out, legacy worker upgrade; checked answers wait and are sent once back.                                                                                                                            | Other writes made offline, storage pressure, Safari/physical phone.                          |
| PDF                             | Prior revision/outbox/SVG/DB proof retained.                                                                                                                                                                                                                                                                                  | Deferred, không tiếp tục focused acceptance.                                                 |

Chọn test đúng owner theo [responsibility/test boundaries](../architecture/frontend-structure.md#8-responsibility-and-test-boundaries); rendered integration chứng minh actual wiring. Test count không thay missing state/owner evidence.

## Viewports và measurement

Rendered scenarios dùng desktop `1440×900`, tablet/touch `820×1180`, Android-width `412×915`; Reader fixtures còn có `390px`. Labels/locales `vi`, `en`, `zh-CN` và keyboard/focus/overflow được kiểm tra ở những surface có receipt. Không coi width emulation là thiết bị/microphone thật.

Resource/CPU/commit measurements R01–R12 nằm trong [report lịch sử](https://github.com/lekhanh2099/chines-app/blob/ab61e2631a689019ab49318d103e4fb10037de74/docs/audits/FEATURE_CODE_QUALITY_REPORT_2026-10-04.md#r01r12-số-đo-đúng-dimension). Notes có 45 isolated contexts (1k/10k/50k chars × 1/5/20 tabs), Search có 1k/10k/50k index fixtures; controlled heap/GC không thành production capacity. Historical hydration CP1 vẫn NOT REPRODUCED, cần server HTML/first-client cùng bundle. Next cancellation-path log attribution không giải thích historical Search cloud 503.

## Latest verified receipt

- Source `1053a088f681423a56a68a17c70565b41356aad4`: [full CI 38056167012](https://github.com/lekhanh2099/chines-app/actions/runs/38056167012) SUCCESS: 1.599 Node, 14 mounted files/59 cases zero skips, 93 SQL/auth-session và 21 product cases zero retry.
- Final local `npm run check`: 281 files/1.599 tests, 53 ordinary opt-in skips, audit0/build132. Mounted execution là proof riêng bên trên.
- Home-final V8 loaded-file coverage pass: statements 57,52%, branches 41,77%, functions 48,20%, lines 59,64%. Config không mở rộng denominator toàn `src`; unimported owners/mounted execution không được tự tính vào whole-app coverage.
- Docs receipt `bcb6b133`: [CI 38057081795](https://github.com/lekhanh2099/chines-app/actions/runs/38057081795) SUCCESS format-only, code/build/browser/E2E deliberately skipped.
- Default Studio input thiếu sibling `reading-course.json`; explicit clean corpus root/26 assets pass trước đó, không ghi default command pass.

Các kết quả trên đã kiểm chứng ngày 10/10, không rerun trong docs cleanup. Publication/deployment/production snapshot và rollback nằm trong master. [Git history trước cleanup](https://github.com/lekhanh2099/chines-app/tree/bcb6b1333abde304e57167962fc18055e1fd83dc/docs) giữ raw receipt/source manifests/prior failures; không dùng temporary artifact paths làm current source of truth.
