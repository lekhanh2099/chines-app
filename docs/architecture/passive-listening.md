# Thư viện nghe

Trang `/skills/nghe-thu-dong` gom bài khóa, bài đọc thêm, phần nghe mở rộng và từ vựng của các giáo trình thành playlist để nghe trong lúc làm việc khác. Người nghe thường không nhìn màn hình: tiếng phải tự chạy tiếp, chuyển trang không được ngắt, và mọi thứ cần thiết phải bấm được từ tai nghe hoặc màn hình khóa.

Tài liệu này là contract của hành vi. Đổi hành vi thì sửa ở đây trong cùng thay đổi.

## Khái niệm

| Tên     | Nghĩa                                                                                                                           |
| ------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Track   | Một bản thu nguyên bài, một phần của bản thu hoặc từ vựng của một bài. `id` ổn định để playlist trên mọi thiết bị trỏ đúng bài. |
| Book    | Một nguồn track theo thứ tự bài: các bản thu (`book`) hoặc từ vựng (`vocab`) của một giáo trình.                                |
| List    | Thứ đang xem và có thể phát: tất cả bản thu, các bài đã đánh dấu, một book, hoặc một playlist của người học.                    |
| Queue   | Bản chụp của list tại lúc bấm phát. Xem list khác không đụng tới queue; list gốc bị xóa thì queue vẫn chạy.                     |
| Session | Queue cộng track đang nghe và vị trí, lưu theo tài khoản trên từng máy.                                                         |
| Line    | Một câu của bài khóa hoặc một từ của track từ vựng, kèm lúc bắt đầu đọc, bản dịch và người nói. Lời bài là các line của track.  |

## Ở đâu có gì

- Máy tính (`lg` trở lên), trong trang: panel playlist bên trái, danh sách bài ở giữa, thanh phát đầy đủ dưới cùng. Nút `Lời bài` ở thanh phát đổi danh sách ở giữa thành lời của bài đang nghe.
- Máy tính, trang khác: thẻ đang phát ở cuối thanh bên. Trang nghe không hiện thẻ này vì đã có thanh phát. Thanh bên thu gọn thì thẻ còn bìa và nút phát.
- Dưới `lg`, mọi trang: một dải ngay trên thanh điều hướng dưới. Nút X cuối dải tắt trình phát. Chạm vào tên bài mở trình phát lớn: lời bài chiếm chỗ của bìa, từ vựng hiện thẻ từ, bài tập nghe hiện bìa. Nút hoặc cử chỉ Back của Android gập trình phát lớn và đóng khung trượt chứ không rời trang (`useCloseRequest`). Safari chưa có `CloseWatcher`: ở đó Back vẫn rời trang và trình phát lớn gập theo.
- Dưới `lg`, tab bài khóa có thanh nghe riêng của bài: chỉ một trong hai thanh hiện (`src/stores/shell/player-bar-store.ts`). Đang nghe playlist mà mở bài thì dải playlist ở lại, thanh của bài thu thành nút tròn. Playlist đang dừng thì nhường chỗ cho thanh của bài, rời trang thì dải hiện lại. Bên nào phát sau thì thanh thuộc về bên đó; chỉ tạm dừng thì không đổi. Đọc một từ hay một câu bằng giọng đọc cũng không đổi.
- Chưa phát gì thì không có thanh, thẻ hay dải nào. Toàn màn hình và chế độ đọc tập trung giấu cả ba, tiếng vẫn chạy.

## Hành vi

### Phát một list

- `Phát tất cả` phát đúng những bài đang hiện (đã lọc theo loại) từ đầu và tắt trộn. `Trộn bài` bật trộn và bắt đầu từ một bài bất kỳ.
- List đang nằm trong queue thì nút chính thành `Tạm dừng` hoặc `Nghe tiếp`, để quay lại trang không lỡ tay phát lại từ đầu. Đổi bộ lọc thành một tập bài khác thì nút lại là `Phát tất cả`.
- Bấm một dòng: phát từ bài đó, theo ngữ cảnh list đang hiện, giữ nguyên trạng thái trộn. Bấm dòng đang phát: dừng hoặc nghe tiếp.
- Bài đang nghe được tô ở list, list đang phát có dấu ở panel, kể cả khi đang xem list khác.

### Chuyển bài

- Với bài đọc thêm có nhiều phần, thư viện dùng cùng mốc với menu nghe của giáo trình (`buildTextListeningParts`). Mỗi phần có tên và thời lượng riêng. Tua, lặp, hẹn giờ, lời bài và vị trí lưu đều tính từ đầu phần. Khi đổi phần trong cùng bản thu, trình phát tua trong file MP3 đang mở.
- Trên Android, một thẻ audio im lặng chạy lặp song song suốt lúc playlist phát (`runtime/media-session-keeper.ts`). Nếu không, giữa hai bài có lúc không thẻ nào phát, Chrome bỏ thông báo phát nhạc và khi tắt màn hình thì Android không cho phát lại: hết một bài là tắt luôn.
- Hết bài tự sang bài sau. Lặp có ba nấc: cả danh sách (mặc định), một bài, không lặp. Không lặp mà hết danh sách thì dừng, quay về bài đầu, chờ bấm phát.
- `Bài sau` ở bài cuối quay về bài đầu. Đang lặp một bài mà bấm `Bài sau` thì vẫn sang bài khác.
- `Bài trước`: đã nghe quá 3 giây thì về đầu bài, chưa quá thì về bài trước. Ở bài đầu chỉ về đầu bài.
- Đang dừng mà bấm `Bài sau` hoặc `Bài trước` thì phát luôn.
- Bật trộn giữa chừng: bài đang nghe chạy tiếp, phần còn lại xáo. Tắt trộn: chạy tiếp từ bài đang nghe theo thứ tự của list. Hết một vòng trộn thì xáo lại, bài vừa nghe không đứng đầu vòng mới.

### Từ vựng

- Mỗi bài học có từ là một track. Từng từ đọc Trung, Việt, rồi Trung lại, xong mới sang từ kế; thứ tự và quãng nghỉ nằm ở `model/vocab-reading.ts`.
- Từ vựng có nhóm riêng dưới cùng của panel, mỗi giáo trình một list, và không nằm trong `Tất cả bài`. Trong playlist của người học thì trộn được với bản thu.
- Đang đọc từ nào thì thanh phát, thẻ, dải và màn hình khóa hiện chữ Hán, pinyin và nghĩa của từ đó; trình phát lớn trên điện thoại hiện thành thẻ từ thay cho bìa.
- Bấm phát thì từ và giọng đọc phải tải về trước. Trong lúc chờ, nút phát ở trạng thái đang tải và thẻ audio phát im lặng, để điện thoại không ngủ và phím tai nghe đã thuộc về trình phát. Dừng, đổi bài hoặc bật tiếng khác lúc này thì tải xong cũng không tự phát.
- Bài sau được tải từ lúc bài đang nghe còn 45 giây, nên chuyển bài không phải chờ. Mỗi lần chỉ tải 48 clip: khoảng một trăm clip cùng lúc thì kho giọng đọc bắt đầu trả lỗi 429.
- Từ không có giọng Việt thì chỉ đọc tiếng Trung; không có giọng Trung thì bỏ qua.
- Thời lượng trên trang là ước tính từ số chữ; mở bài nào thì bài đó hiện số thật.

### Lời bài

- Câu đang đọc sáng lên và tự cuộn tới chỗ khoảng một phần tư phía trên khung, để thấy trước mấy câu sắp tới.
- Trong câu đang nghe, từng chữ sáng lần lượt theo vị trí phát của bản thu gốc trên máy tính và điện thoại. Thời điểm mỗi chữ được ước tính trong khoảng bắt đầu và kết thúc của câu, bỏ qua dấu câu và khoảng trắng. Giữa hai câu không có chữ nào sáng. Tạm dừng giữ nguyên vị trí, tua hoặc đổi tốc độ thì chữ theo tiếng. Không gọi TTS.
- Bấm một câu thì nghe từ câu đó. Đang dừng mà bấm câu thì phát luôn, khác với thanh tua.
- Cuộn tay tới khi câu đang đọc ra khỏi khung thì chữ đứng yên và hiện nút `Về chỗ đang đọc`. Bấm nút, bấm một câu hoặc cuộn về lại thì chữ chạy theo tiếp. Cuộn nhẹ mà câu vẫn trong khung thì không tính là đi chỗ khác. Ngón tay còn giữ trên chữ thì chữ không tự cuộn.
- `Pinyin` và `Nghĩa` bật tắt riêng, nhớ theo máy, mặc định chỉ hiện nghĩa. Bật tắt hay xoay máy thì câu đang đọc vẫn ở chỗ cũ. Từ điển pinyin nặng nên chỉ tải khi bật.
- Lời được tải ngầm ngay khi bài có tiếng: mở ra là thấy, và bài đã nghe thì mất mạng vẫn có lời. Trình phát đang dừng thì không tải gì.
- Tên bài và tiêu đề đoạn được đọc trong bản thu cũng là một câu. Giáo trình không dịch tên bài nên chỗ đó chỉ có chữ Hán.
- Trên máy tính, chuyển bài thì hiện lời bài mới. Mở một list, tạo playlist hoặc bấm tên bài ở thanh phát thì lời đóng lại; đóng rồi thì danh sách còn đúng chỗ đang cuộn. Tải lại trang thì lời vẫn mở.
- Trên máy tính, track từ vựng hiện mỗi từ một dòng, luôn đủ pinyin và nghĩa. Bản thu bài tập nghe không có mốc từng câu nên không có lời, chỉ có nút `Mở bài`.

### Bài đã đánh dấu

- `Bài đã đánh dấu` là list tự gom, đứng ngay dưới `Tất cả bài nghe`: mọi bản thu rồi tới từ vựng của những bài học mang dấu trang, theo thứ tự giáo trình. Dấu trang là dấu ở trang giáo trình (`bookmarks.lessons`), cùng dữ liệu với `Bài đã đánh dấu` của khung ôn từ. Trang nghe chỉ đọc, không đặt hay bỏ dấu.
- Đánh dấu hay bỏ dấu một bài thì list đổi theo. Queue đang phát thì không đổi, như mọi list không phải playlist của người học.
- `Tất cả bài nghe` và từng giáo trình có chip `Đã đánh dấu`, dùng chung được với chip loại bài. List không có bài nào mang dấu thì không có chip. `Chọn bài` của playlist lọc được theo `Bài đã đánh dấu`.
- Dấu chưa đọc xong thì list báo đang tải chứ không báo trống. Bài mang dấu mà không có gì để nghe thì không nằm trong list.

### Tua, tốc độ, hẹn giờ

- Thanh tua kéo được bằng tay, chuột và phím. Đang dừng mà tua thì vẫn dừng.
- Phím tắt chỉ có ở trang nghe, khi không gõ chữ: Space phát/dừng, ← → tua 5 giây hoặc nhảy từng từ khi đang nghe từ vựng, Shift+← → đổi bài, `[` `]` đổi tốc độ. Bấm chuột vào một nút rồi thì Space vẫn là phát/dừng; đi bằng Tab thì Space bấm nút đang được chọn. Trang khác không nhận phím để khỏi tranh với trình phát của bài học. Phím media và tai nghe dùng được ở mọi trang.
- ← trong từ vựng: đã nghe quá 1,5 giây thì đọc lại từ đó, chưa quá thì về từ trước.
- Tốc độ 0,75 / 1 / 1,25 / 1,5, mỗi lần bấm sang nấc kế, áp dụng cho mọi bài và được nhớ.
- Hẹn giờ 15, 30, 45, 60 phút hoặc hết bài này. Đồng hồ đếm thời gian đang nghe, dừng thì đồng hồ cũng dừng. Hết giờ: dừng và tự xóa hẹn. `Hết bài này` dừng ở đầu bài kế tiếp. Tải lại trang thì bỏ hẹn.

### Một lúc chỉ một tiếng

- Phát playlist làm im mọi tiếng khác của app. Tiếng khác bắt đầu thì playlist dừng tại chỗ: đọc từ, chép chính tả, bản thu bài học, video shadowing, và mọi thẻ audio hay video trên trang, như bản ghi giọng của người học.
- Playlist không tự phát lại sau đó: chép chính tả và chuỗi câu phát từng đoạn nối nhau, tự chạy lại sẽ chen vào giữa. Bấm nút phát là nghe tiếp từ chỗ dừng.
- Phím tai nghe và màn hình khóa: sau khi đọc từ hoặc chép chính tả, phím vẫn là của playlist. Bản thu bài học, video, thẻ audio trên trang hoặc tab khác thì lấy luôn phím; muốn trả phím cho playlist phải bấm nút phát của nó. Nút dừng hẳn của màn hình khóa dừng tiếng và giữ queue.
- Hai tab cùng mở app: tab nào bấm phát thì tab kia dừng. Tab phát sau cùng là tab được nhớ khi tải lại.

### Lỗi và mất mạng

- Track lỗi giữa chừng được tải lại một lần tại đúng vị trí, vẫn lỗi thì sang track sau. Service worker giữ bản thu đã nghe nên khi mất mạng các track đó vẫn phát. Từ vựng đã nghe cũng vậy: trình duyệt giữ JSON bài học theo từng bản deploy, Cache Storage giữ giọng đọc và danh sách của nó.
- Cả queue đều lỗi, hoặc không lặp mà bài cuối lỗi, thì dừng ở chỗ tiếng bị ngắt, báo `Chưa tải được audio`, nút phát thử lại.

### Rời đi và quay lại

- Tải lại trang hoặc mở lại app: hiện lại đúng bài, đúng vị trí, đang dừng. App không bao giờ tự phát.
- `Tắt trình phát` dừng tiếng, ẩn mọi trình phát, quên queue. Playlist không mất.
- Đăng xuất dừng tiếng. Session nằm theo tài khoản nên người khác đăng nhập không thấy.

### Playlist của người học

- ID cũ của một bản thu trỏ đến đủ các phần theo thứ tự trong sách. Mỗi phần có ID riêng ghép từ ID bản thu và ID tiêu đề trong sách. Mở playlist cũ chỉ hiển thị các phần, khi người học chỉnh danh sách mới lưu các ID riêng.
- `+` mở một playlist mới ở chế độ sửa: ô tên và khung `Chọn bài`. Playlist chỉ được lưu khi có bài đầu tiên hoặc khi đổi tên, nên mở ra rồi đóng lại không để rác.
- Trong khung `Chọn bài` mỗi lần tick là lưu ngay, không có nút lưu. Bài mới vào cuối danh sách. Đổi thứ tự bằng `Chuyển lên`, `Chuyển xuống`.
- `Lưu thành playlist` chép những bài đang hiện của một giáo trình thành playlist mới rồi mở chế độ sửa để bớt bài.
- Sửa playlist đang phát thì queue theo ngay: bài thêm vào nằm cuối, bài bỏ ra không phát nữa, riêng bài đang nghe chạy hết. Mỗi bài chỉ có một lần trong playlist.
- Xóa playlist, bỏ bài khỏi playlist và `Bỏ chọn` làm ngay, có `Hoàn tác`.
- `Bài tập nghe` (file câu hỏi trắc nghiệm) mặc định không nằm trong list. Người học tự bật `Kèm bài tập nghe`, lựa chọn được nhớ. Trong playlist thì bài tập đã tick luôn được giữ.

## Dữ liệu

| Dữ liệu                             | Nơi sở hữu                                                                                                          |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Danh mục track                      | `server/listening-catalog.server.ts`, dựng lúc build từ JSON giáo trình, vào trang qua props (chỉ metadata)         |
| List đang xem                       | Query `?list=` của trang                                                                                            |
| Queue, trạng thái phát, tốc độ, lặp | `runtime/listening-player-store.ts`; chỉ `listening-player.ts` ghi, theo sự kiện của thẻ audio                      |
| Bài đã đánh dấu                     | `bookmarks.lessons` của learning state, đọc qua `useLearningState`; `lessons` của mỗi book nối bài học với track    |
| Lời bài đang mở trên máy tính       | Query `?text=1` của trang                                                                                           |
| Câu và mốc giờ                      | `sentenceAudioCues` trong JSON bài học, ghép thành line ở `model/track-lines.ts`; pinyin tính trên máy              |
| Bật tắt pinyin và nghĩa             | `runtime/listening-text-store.ts`, lưu theo máy chứ không theo tài khoản                                            |
| Từ của một bài, giọng đọc           | JSON bài học qua `/api/hanzihome/textbooks`, clip của voice pack (`src/lib/audio/voice-pack.ts`)                    |
| File ghép của từ vựng, mốc từng từ  | `runtime/vocab-recording.ts`, chỉ trong bộ nhớ: bài đang nghe và bài kế                                             |
| Playlist, tùy chọn kèm bài tập      | `runtime/listening-library-store.ts`                                                                                |
| Lưu trên máy                        | `local/`, versioned storage, khóa theo tài khoản. Queue mang đủ metadata nên trang khác không cần danh mục          |
| Đồng bộ playlist giữa các máy       | Nguồn `sync:listening-playlists` của `personal-learning/sync`: từng playlist, bản sửa sau thắng, xóa để lại dấu xóa |

Session không đồng bộ giữa các máy: mỗi máy nghe một nơi. Layout chỉ tải phần nhẹ; code phát và giao diện của thẻ, dải chỉ tải khi có queue.

## Mở rộng

- **Thêm giáo trình hoặc nguồn mới**: thêm một book trong `listening-catalog.server.ts` với `id` track ổn định. Trang, trình phát, playlist và đồng bộ không phải sửa.
- **Thêm loại bài**: thêm giá trị vào `listeningTrackKindSchema` và tên trong `PassiveListening.kinds`; chip lọc tự có.
- **Đổi cách đọc từ vựng** (Việt trước, chậm hơn, thêm câu ví dụ): sửa `model/vocab-reading.ts` rồi đo lại ba hệ số ước tính ở đó.
- **Track ghép từ nhiều clip khác**: làm như `runtime/vocab-recording.ts`, trả về một file và các mốc. Ghép thành một file thay vì phát từng clip vì điện thoại tắt màn hình không cho trang chạy code giữa hai clip. Các clip phải cùng một định dạng MP3; file nào khác thì báo lỗi chứ không ghép.
- **Lời cho nguồn mới**: trả về `TrackLine[]` trong `components/text/useTrackText.ts`. Khung chữ, phần chạy theo và cài đặt không phải sửa.
- **Thêm việc trên câu** (lặp một câu, ← → nhảy từng câu, tra từ, lưu câu): `lineIndexAt` cho biết câu đang đọc, `playFrom` nghe từ một câu.
- **Lời ở bề mặt khác**: `TrackText` chỉ cần track và một chỗ có chiều cao.
- **Phát tiếp theo, xem hàng chờ**: queue đã tách `tracks` khỏi `order`, chỉ cần thêm phép chèn thuần trong `model/listening-queue.ts`.
- **Bề mặt phát mới** (PiP, widget Trang chủ): đọc store và gọi lệnh của `listeningPlayer`, không tạo thẻ audio thứ hai.
- **Tiếng mới trong app**: gọi `claimAudioFocus` hoặc `pauseOtherLessonAudio` trước khi phát thì playlist tự nhường.
