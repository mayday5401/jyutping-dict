# 粵拼及倉頡查字器（Jyutping & Cangjie Lookup）

一個純靜態前端（Zero-Build HTML / CSS / JavaScript）的**粵語拼音（Jyutping）、國際音標（IPA）、倉頡／速成碼查詢及粵語拼音方案互轉**網頁工具，採用 Dark Mode 設計，可直接上傳至 GitHub 並透過 **GitHub Pages** 託管。

## 主要功能

- **即時漢字查字（粵拼 ＋ IPA ＋ 倉頡／速成）**
  - 支援多字詞組自動消歧（例如 `銀行` vs `行街`、`長大` vs `長短`）。
  - 支援繁體／簡體中文、粵語用字及常用全形標點符號。
  - 支援**四種顯示模式**：
    1. **分開顯示**：分別列出粵拼（或自選其他拼音方案）、倉頡／速成字卡網格、國際音標（IPA）。
    2. **直接標注粵拼**：以 `<ruby>` 方式直接於漢字上方標注粵拼。
    3. **直接標注倉頡**：以 `<ruby>` 方式直接於漢字上方標注倉頡或速成碼。
    4. **雙行標注**：同時於漢字上方標注粵拼與倉頡／速成碼。
  - **調形顯示**：一鍵切換顯示粵語六聲調形符號。
  - **倉頡／速成選項**：支援切換速成碼（Quick）、倉頡中文字母（日月金木…）及英文字母（A–Z），並可於字卡一併顯示粵拼，設定自動儲存於 `localStorage`。
  - **多音字詳細彈窗**：點擊任意字卡即可查看該字的所有粵拼讀音、IPA、倉頡與速成拆碼，並可單擊複製。
  - **5 秒復原清除**：誤按「清除」後提供 5 秒倒數「復原」按鈕。
- **粵語拼音方案互轉（11 種格式）**
  - 支援耶魯拼音（數字／調符）、教院拼音、黃錫凌（數字／調符）、國際音標（IPA）、粵拼（Jyutping）、廣州拼音、劉錫祥、粵語拼音字（數字／調符）之間的雙向即時轉換。
  - 支援一鍵匯入查字器的粵拼結果作進一步方案轉換。

## 手動部署到 GitHub Pages 步驟

1. 在 GitHub 建立一個新的 Repository（例如 `jyutping-cangjie-lookup`）。
2. 將本資料夾內的所有檔案推送到該 Repository 的 `main` 分支：
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Jyutping & Cangjie Lookup"
   git branch -M main
   git remote add origin https://github.com/<你的用戶名>/<你的Repo名稱>.git
   git push -u origin main
   ```
3. 打開 GitHub Repository 的 **Settings → Pages**。
4. 在 **Build and deployment → Source** 選擇 **Deploy from a branch**。
5. Branch 選擇 **`main`**、資料夾選擇 **`/ (root)`**，然後按 **Save**。
6. 等待約 1–2 分鐘，即可透過 `https://<你的用戶名>.github.io/<你的Repo名稱>/` 使用。

## 參考資料與開源鳴謝

- 版面佈局靈感（轉換為 Dark Mode）：[jyutping.net/converter](https://jyutping.net/converter)
- 粵拼詞庫與上下文消歧資料：[CanCLID/ToJyutping](https://github.com/CanCLID/ToJyutping)（BSD 2-Clause License）
- 粵語拼音方案互轉資料：[dohliam/pingyam-js](https://github.com/dohliam/pingyam-js)（MIT License）及 [kfcd/pingyam](https://github.com/kfcd/pingyam)（CC BY License）
- 倉頡／速成查字功能參考與 Unihan `kCangjie` 數據：[kennethkn/cangjie-sucheng-lookup](https://github.com/kennethkn/cangjie-sucheng-lookup) 及 [Unicode Unihan Database](https://unicode.org/charts/unihan.html)
