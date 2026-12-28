# Cờ Caro Studio

Cờ Caro trên bàn mở rộng, chơi hai người hoặc đấu AI. Luật Caro Việt yêu cầu không bị chặn cả hai đầu; Gomoku tính thắng khi có ít nhất năm quân liên tiếp. Bản web máy tính giữ cảnh Three.js. Android dùng bàn cảm ứng 2D vẽ bằng Canvas để kéo và chụm mượt trên điện thoại và Galaxy Tab S10 FE.

## Chạy web

Cài Node.js 22 và npm, sau đó chạy

```sh
npm ci
npm run dev
```

Mở địa chỉ Vite hiển thị. Có thể dùng Bun với `bun install` và `bun run dev`. Kiểm tra bằng `npm run lint`, `npm test`, `npm run build`. Với kiểm thử giao diện, chạy `npx playwright install chromium` rồi `npm run test:ui`.

## Build Android

Cài Node.js 22, JDK 21, Android Studio và Android SDK Platform 36 cùng Build Tools 36.0.0. Sau khi cài phụ thuộc và đồng bộ tài nguyên

```sh
npm ci
npm run android:sync
```

Mở thư mục `android` trong Android Studio, đồng bộ Gradle và chọn thiết bị. Hoặc dùng dòng lệnh

```sh
cd android
./gradlew assembleDebug
./gradlew bundleRelease
```

Trên Windows dùng `gradlew.bat`. APK nằm trong `android/app/build/outputs/apk/debug/`. AAB release chưa ký nằm trong `android/app/build/outputs/bundle/release/`. Cấu hình khóa release riêng trước khi phát hành. Chạy lại `npm run android:sync` mỗi khi sửa mã web.

## Tải APK từ GitHub Actions

1. Mở **Actions → Android build**, chọn lượt chạy thành công của nhánh cần dùng.
2. Tải artifact **co-caro-android**, giải nén và lấy `app-debug.apk`.
3. Chuyển APK lên Galaxy Tab S10 FE, mở tệp và cấp quyền cài từ nguồn này khi Android yêu cầu. Có thể tắt quyền sau khi cài.

Nếu đã bật gỡ lỗi và cấp quyền ADB, kiểm tra thiết bị rồi cài

```sh
adb devices
adb -s DEVICE_SERIAL install -r app-debug.apk
```

Bản debug trên CI mặc định dùng khóa tạm thời nên các lần dựng có thể khác chữ ký. Để cập nhật đè và giữ dữ liệu, cấu hình các secrets `ANDROID_DEBUG_KEYSTORE_BASE64`, `ANDROID_DEBUG_STORE_PASSWORD`, `ANDROID_DEBUG_KEY_PASSWORD`, `ANDROID_DEBUG_KEY_ALIAS` bằng khóa riêng được bảo vệ. Không đưa khóa vào repository. Android sẽ từ chối cập nhật nếu chữ ký khác. Gỡ ứng dụng sẽ xóa dữ liệu trên thiết bị.

## Điều khiển và dữ liệu

Chạm ô để đánh, kéo để di chuyển, chụm hai ngón để phóng hoặc thu. Nút căn giữa đưa bàn về nước gần nhất. Các nút Đi lại, Lịch sử, Ván mới và Tạm dừng luôn có sẵn khi chơi. Chuyển chế độ hoặc luật trong bảng Ván mới.

Ván đang chơi, lịch sử hoàn tác, kỷ lục và tùy chọn được lưu trên thiết bị. Khi ứng dụng ra nền, ván được lưu và tạm dừng. Tài nguyên, font và âm thanh được đóng gói để chơi offline.
