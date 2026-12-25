# Nghe thụ động: hành vi và điểm mở rộng

Trang `/skills/nghe-thu-dong` gom bài khóa, bài đọc thêm và phần nghe mở rộng của các giáo trình thành playlist để nghe trong lúc làm việc khác. Người nghe thường không nhìn màn hình: tiếng phải tự chạy tiếp, chuyển trang không được ngắt, và mọi thứ cần thiết phải bấm được từ tai nghe hoặc màn hình khóa.

Tài liệu này là contract của hành vi. Đổi hành vi thì sửa ở đây trong cùng thay đổi.

## Khái niệm

| Tên     | Nghĩa                                                                                                       |
| ------- | ----------------------------------------------------------------------------------------------------------- |
| Track   | Một bản thu nguyên bài. `id` không bao giờ đổi vì playlist trên mọi máy trỏ vào nó.                         |
| Book    | Một nguồn track, hiện là một giáo trình, theo thứ tự bài.                                                   |
| List    | Thứ đang xem và có thể phát: tất cả bài, một book, hoặc một playlist của người học.                         |
| Queue   | Bản chụp của list tại lúc bấm phát. Xem list khác không đụng tới queue; list gốc bị xóa thì queue vẫn chạy. |
| Session | Queue cộng track đang nghe và vị trí, lưu theo tài khoản trên từng máy.                                     |

## Ở đâu có gì

- Máy tính (`lg` trở lên), trong trang: panel playlist bên trái, danh sách bài ở giữa, thanh phát đầy đủ dưới cùng.
- Máy tính, trang khác: thẻ đang phát ở cuối thanh bên. Trang nghe không hiện thẻ này vì đã có thanh phát. Thanh bên thu gọn thì thẻ còn bìa và nút phát.
- Dưới `lg`, mọi trang: một dải ngay trên thanh điều hướng dưới. Chạm vào tên bài mở trình phát lớn. Nút hoặc cử chỉ Back của Android gập trình phát lớn và đóng khung trượt chứ không rời trang (`useCloseRequest`). Safari chưa có `CloseWatcher`: ở đó Back vẫn rời trang và trình phát lớn gập theo.
- Chưa phát gì thì không có thanh, thẻ hay dải nào. Toàn màn hình và chế độ đọc tập trung giấu cả ba, tiếng vẫn chạy.

## Hành vi

### Phát một list

- `Phát tất cả` phát đúng những bài đang hiện (đã lọc theo loại) từ đầu và tắt trộn. `Trộn bài` bật trộn và bắt đầu từ một bài bất kỳ.
- List đang nằm trong queue thì nút chính thành `Tạm dừng` hoặc `Nghe tiếp`, để quay lại trang không lỡ tay phát lại từ đầu. Đổi bộ lọc thành một tập bài khác thì nút lại là `Phát tất cả`.
- Bấm một dòng: phát từ bài đó, theo ngữ cảnh list đang hiện, giữ nguyên trạng thái trộn. Bấm dòng đang phát: dừng hoặc nghe tiếp.
- Bài đang nghe được tô ở list, list đang phát có dấu ở panel, kể cả khi đang xem list khác.

### Chuyển bài

- Hết bài tự sang bài sau. Lặp có ba nấc: cả danh sách (mặc định), một bài, không lặp. Không lặp mà hết danh sách thì dừng, quay về bài đầu, chờ bấm phát.
- `Bài sau` ở bài cuối quay về bài đầu. Đang lặp một bài mà bấm `Bài sau` thì vẫn sang bài khác.
- `Bài trước`: đã nghe quá 3 giây thì về đầu bài, chưa quá thì về bài trước. Ở bài đầu chỉ về đầu bài.
- Đang dừng mà bấm `Bài sau` hoặc `Bài trước` thì phát luôn.
- Bật trộn giữa chừng: bài đang nghe chạy tiếp, phần còn lại xáo. Tắt trộn: chạy tiếp từ bài đang nghe theo thứ tự của list. Hết một vòng trộn thì xáo lại, bài vừa nghe không đứng đầu vòng mới.

### Tua, tốc độ, hẹn giờ

- Thanh tua kéo được bằng tay, chuột và phím. Đang dừng mà tua thì vẫn dừng.
- Phím tắt chỉ có ở trang nghe, khi không gõ chữ: Space phát/dừng, ← → tua 5 giây, Shift+← → đổi bài, `[` `]` đổi tốc độ. Bấm chuột vào một nút rồi thì Space vẫn là phát/dừng; đi bằng Tab thì Space bấm nút đang được chọn. Trang khác không nhận phím để khỏi tranh với trình phát của bài học. Phím media và tai nghe dùng được ở mọi trang.
- Tốc độ 0,75 / 1 / 1,25 / 1,5, mỗi lần bấm sang nấc kế, áp dụng cho mọi bài và được nhớ.
- Hẹn giờ 15, 30, 45, 60 phút hoặc hết bài này. Đồng hồ đếm thời gian đang nghe, dừng thì đồng hồ cũng dừng. Hết giờ: dừng và tự xóa hẹn. `Hết bài này` dừng ở đầu bài kế tiếp. Tải lại trang thì bỏ hẹn.

### Một lúc chỉ một tiếng

- Phát playlist làm im mọi tiếng khác của app. Tiếng khác bắt đầu thì playlist dừng tại chỗ: đọc từ, chép chính tả, bản thu bài học, video shadowing, và mọi thẻ audio hay video trên trang, như bản ghi giọng của người học.
- Playlist không tự phát lại sau đó: chép chính tả và chuỗi câu phát từng đoạn nối nhau, tự chạy lại sẽ chen vào giữa. Bấm nút phát là nghe tiếp từ chỗ dừng.
- Phím tai nghe và màn hình khóa: sau khi đọc từ hoặc chép chính tả, phím vẫn là của playlist. Bản thu bài học, video, thẻ audio trên trang hoặc tab khác thì lấy luôn phím; muốn trả phím cho playlist phải bấm nút phát của nó. Nút dừng hẳn của màn hình khóa dừng tiếng và giữ queue.
- Hai tab cùng mở app: tab nào bấm phát thì tab kia dừng. Tab phát sau cùng là tab được nhớ khi tải lại.

### Lỗi và mất mạng

- Track lỗi giữa chừng được tải lại một lần tại đúng vị trí, vẫn lỗi thì sang track sau. Service worker giữ bản thu đã nghe nên khi mất mạng các track đó vẫn phát.
- Cả queue đều lỗi, hoặc không lặp mà bài cuối lỗi, thì dừng ở chỗ tiếng bị ngắt, báo `Chưa tải được audio`, nút phát thử lại.

### Rời đi và quay lại

- Tải lại trang hoặc mở lại app: hiện lại đúng bài, đúng vị trí, đang dừng. App không bao giờ tự phát.
- `Tắt trình phát` dừng tiếng, ẩn mọi trình phát, quên queue. Playlist không mất.
- Đăng xuất dừng tiếng. Session nằm theo tài khoản nên người khác đăng nhập không thấy.

### Playlist của người học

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
| Playlist, tùy chọn kèm bài tập      | `runtime/listening-library-store.ts`                                                                                |
| Lưu trên máy                        | `local/`, versioned storage, khóa theo tài khoản. Queue mang đủ metadata nên trang khác không cần danh mục          |
| Đồng bộ playlist giữa các máy       | Nguồn `sync:listening-playlists` của `personal-learning/sync`: từng playlist, bản sửa sau thắng, xóa để lại dấu xóa |

Session không đồng bộ giữa các máy: mỗi máy nghe một nơi. Layout chỉ tải phần nhẹ; code phát và giao diện của thẻ, dải chỉ tải khi có queue.

## Mở rộng

- **Thêm giáo trình hoặc nguồn mới**: thêm một book trong `listening-catalog.server.ts` với `id` track ổn định. Trang, trình phát, playlist và đồng bộ không phải sửa.
- **Thêm loại bài**: thêm giá trị vào `listeningTrackKindSchema` và tên trong `PassiveListening.kinds`; chip lọc tự có.
- **Track nhiều đoạn, như từ vựng Trung, Việt, Trung**: một track vẫn là một dòng, `src` mở rộng thành chuỗi đoạn. Chỉ `listening-player.ts` biết cách phát một track, phần còn lại chỉ dùng `id`, tên và thời lượng.
- **Lời chạy theo tiếng**: `positionSec` và track đang nghe có sẵn trong store; mốc câu nằm ở `sentenceAudioCues` của bài học, lấy theo `href`.
- **Phát tiếp theo, xem hàng chờ**: queue đã tách `tracks` khỏi `order`, chỉ cần thêm phép chèn thuần trong `model/listening-queue.ts`.
- **Bề mặt phát mới** (PiP, widget Trang chủ): đọc store và gọi lệnh của `listeningPlayer`, không tạo thẻ audio thứ hai.
- **Tiếng mới trong app**: gọi `claimAudioFocus` hoặc `pauseOtherLessonAudio` trước khi phát thì playlist tự nhường.
