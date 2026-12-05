# 6070 인생트로트 · GitHub Pages 공개 홈페이지

## 실행과 게시

압축을 풀고 `index.html`을 브라우저에서 열면 홈페이지를 확인할 수 있습니다.

1. GitHub에서 공개 저장소를 만듭니다.
2. 압축을 푼 뒤 **폴더 안의 파일들**을 저장소 최상위에 올립니다. 올린 후 `index.html`이 저장소 첫 화면에 보여야 합니다. `.nojekyll` 파일은 웹 업로드에서 빠졌다면 GitHub의 **Add file → Create new file**에서 이 이름으로 빈 파일을 만들면 됩니다.
3. **Settings → Pages → Deploy from a branch**를 선택한 뒤 브랜치를 `main`, 폴더를 `/(root)`로 지정해 저장합니다. GitHub가 표시하는 임시 주소에서 화면을 확인합니다. [GitHub Pages 게시 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
4. 도메인 소유권을 확인하고, **Settings → Pages → Custom domain**에 `yanadu.com`을 추가합니다. 그 후 도메인 등록 업체에서 GitHub 공식 안내에 맞게 DNS를 설정하고, 인증서가 준비되면 **Enforce HTTPS**를 켭니다. 이미 도메인에서 메일을 사용 중이라면 메일 관련 DNS 레코드는 유지합니다. [GitHub 사용자 지정 도메인 설정](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

## 콘텐츠 바꾸기

GitHub 저장소에서 `content.js`를 열고 연필 버튼으로 편집한 뒤 **Commit changes**를 누르면 다음 배포에 반영됩니다. 아래 예제의 `VIDEO_ID`와 `FILE_ID`에는 실제 개별 영상·파일 주소를 넣으세요. 항목을 늘릴 때는 객체 사이에 쉼표를 넣습니다.

```js
const siteContent = {
  featured: [
    { title: "대표 영상 제목", url: "https://www.youtube.com/watch?v=VIDEO_ID" }
  ],
  music: [
    { title: "곡 제목", url: "https://drive.google.com/file/d/FILE_ID/view", description: "곡 소개" }
  ],
  notices: [
    { title: "홈페이지 오픈 안내", date: "2026-12-06", body: "공지 본문" }
  ]
};
```

- `featured`에는 YouTube **개별 영상** 링크를 등록합니다. 채널 링크 3개는 `index.html`에 연결되어 있습니다. 운영 채널 2·3의 표시 이름도 그 파일에서 바꿀 수 있습니다.
- `music`에는 공개 Google Drive 파일이나 YouTube 개별 영상 링크를 등록합니다. Drive 파일을 비로그인 방문자에게 공개하려면 Drive에서 해당 파일의 공유 권한을 ‘링크가 있는 모든 사용자’로 설정합니다. 재생기를 열 수 없는 경우 원본 링크를 사용할 수 있습니다.
- 이 공개 버전에는 방문자 글쓰기, 로그인, 관리자 화면, 회원용 스튜디오가 포함되어 있지 않습니다. 공지와 자료실은 GitHub 저장소를 편집할 수 있는 사람이 업데이트합니다.
