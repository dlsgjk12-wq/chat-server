<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, interactive-widget=resizes-content" />
  <title>[테스트] 랜덤 앙스타 트친 찾기</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css" />
  <style>
    html, body {
      background-color: #f3f9ff;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans KR", "Noto Sans JP", sans-serif;
      touch-action: manipulation;
    }
    .soft-card {
      box-shadow: 0 3px 14px 0 rgba(56, 189, 248, 0.1);
    }
    @keyframes pulseRing {
      0%, 100% { transform: scale(1); opacity: 0.9; }
      50% { transform: scale(1.08); opacity: 0.5; }
    }
    .matching-pulse {
      animation: pulseRing 1.5s infinite ease-in-out;
    }
  </style>
</head>
<body class="text-slate-700 min-h-dvh flex flex-col">

  <!-- 상단 헤더 -->
  <header id="mainHeader" class="bg-white/95 border-b border-sky-100 sticky top-0 z-20 shrink-0">
    <div class="max-w-lg mx-auto px-4 py-3 flex items-center justify-between gap-2">
      <div class="flex items-center space-x-2 min-w-0">
        <span class="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
          <i class="fa-solid fa-flask text-sm"></i>
        </span>
        <h1 id="appTitle" class="text-[14px] font-extrabold text-sky-950 truncate">[테스트] 랜덤 앙스타 트친 찾기</h1>
      </div>

      <div class="flex items-center gap-1.5 shrink-0">
        <span id="wsBadge" class="text-[10px] font-bold px-2 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
          연결 중
        </span>
        <select id="langSelect" onchange="changeLanguage(this.value)" aria-label="Language" class="text-[16px] sm:text-[11px] font-bold px-2 py-1 rounded-lg bg-slate-50 text-slate-700 border border-slate-200 focus:outline-none focus:border-sky-300">
          <option value="ko">KR</option>
          <option value="ja">JP</option>
          <option value="en">EN</option>
        </select>
      </div>
    </div>

    <!-- 메인 모드 탭 -->
    <div class="max-w-lg mx-auto px-4 pb-2.5 flex gap-2">
      <button type="button" id="tabRandomBtn" onclick="switchTopTab('random')" class="flex-1 py-2 rounded-xl text-xs font-extrabold transition bg-sky-500 text-white shadow-2xs">
        <i class="fa-solid fa-shuffle mr-1"></i>
        <span id="tabRandomLabel">1:1 랜덤 트친 찾기</span>
      </button>
      <button type="button" id="tabBoardBtn" onclick="switchTopTab('board')" class="flex-1 py-2 rounded-xl text-xs font-extrabold transition bg-sky-50 text-sky-800 border border-sky-100 hover:bg-sky-100/70">
        <i class="fa-solid fa-rotate-left mr-1"></i>
        <span id="tabBoardLabel">튕긴 트친 찾기</span>
      </button>
    </div>
  </header>

  <!-- 메인 컨테이너 -->
  <main id="mainContainer" class="max-w-lg mx-auto w-full px-4 pt-4 pb-6 flex-1 flex flex-col min-h-0 space-y-3.5">

    <!-- ================= 1:1 랜덤 매칭 영역 ================= -->
    <div id="randomModeWrapper" class="space-y-3.5 flex-1 flex flex-col min-h-0">

      <!-- 로비 화면 -->
      <section id="lobbyView" class="bg-white rounded-2xl p-4 border border-sky-100 soft-card space-y-4">
        <div class="flex items-start justify-between gap-2">
          <div class="space-y-1">
            <h2 id="lobbyHeading" class="text-sm font-extrabold text-sky-950">유닛을 선택해 주세요 (선택 사항 · 최대 2개)</h2>
            <p id="lobbySubheading" class="text-[11px] text-slate-500">
              선택하지 않고 바로 시작하면 <span class="font-bold text-sky-700">「앙스타 P」</span>로 입장해요.
            </p>
          </div>
          <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 shrink-0">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span id="onlineCountText" class="text-[11px] font-extrabold">현재 접속 중 0명</span>
          </div>
        </div>

        <div class="rounded-xl bg-sky-50/80 border border-sky-100 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span id="selectedUnitLabel" class="text-[11px] font-bold text-slate-500 shrink-0">대화방 닉네임</span>
          <span id="unitPreview" class="text-xs font-extrabold text-sky-800 bg-white px-2.5 py-1 rounded-lg border border-sky-200/70 truncate">
            앙스타 P
          </span>
        </div>

        <div class="rounded-xl bg-slate-50/90 border border-slate-200/70 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span id="matchLangLabel" class="text-[11px] font-bold text-slate-500 shrink-0">매칭 언어</span>
          <div class="inline-flex rounded-lg bg-white p-0.5 border border-sky-100 shrink-0">
            <button type="button" id="matchLangAllBtn" onclick="setMatchLangMode('all')" class="px-2.5 py-1 rounded-md text-[11px] font-extrabold transition bg-sky-500 text-white">
              전체 (ALL)
            </button>
            <button type="button" id="matchLangSameBtn" onclick="setMatchLangMode('same')" class="px-2.5 py-1 rounded-md text-[11px] font-extrabold transition text-slate-600 hover:text-sky-700">
              같은 언어만 (KR)
            </button>
          </div>
        </div>

        <div id="unitGrid" class="grid grid-cols-2 gap-2"></div>

        <p id="lobbyNotice" class="hidden text-[11px] font-bold text-rose-500 text-center"></p>

        <button type="button" id="startMatchBtn" onclick="startMatching()" class="w-full py-3 rounded-xl bg-sky-500 hover:bg-sky-600 active:scale-[0.99] text-white font-extrabold text-xs transition flex items-center justify-center gap-2 shadow-2xs cursor-pointer">
          <i class="fa-solid fa-shuffle text-[11px]"></i>
          <span id="startMatchLabel">랜덤 트친 찾기</span>
        </button>
      </section>

      <!-- 매칭 대기 화면 -->
      <section id="matchingView" class="hidden bg-white rounded-2xl p-6 border border-sky-100 soft-card text-center space-y-4">
        <div class="w-14 h-14 mx-auto rounded-full bg-sky-100 text-sky-500 flex items-center justify-center matching-pulse">
          <i class="fa-solid fa-magnifying-glass text-lg"></i>
        </div>
        <div class="space-y-1.5">
          <p id="matchingMyUnit" class="text-xs font-extrabold text-sky-700"></p>
          <p id="matchingLangInfo" class="text-[11px] font-bold text-slate-500"></p>
          <h2 id="matchingHeading" class="text-sm font-extrabold text-slate-800">매칭할 트친을 기다리는 중이에요...</h2>
          <p id="matchingSubheading" class="text-[11px] text-slate-400">다른 접속자가 매칭을 시작하면 연결됩니다. 답장이 없으면 나가기로 새 상대를 찾아보세요.</p>
        </div>
        <button type="button" id="cancelMatchBtn" onclick="cancelMatching()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-extrabold text-xs transition">
          매칭 취소
        </button>
      </section>

      <!-- 1:1 채팅방 화면 -->
      <section id="chatView" class="hidden bg-white rounded-2xl border border-sky-100 soft-card flex-1 min-h-0 flex flex-col overflow-hidden">
        <div class="px-4 py-2.5 border-b border-sky-100 bg-sky-50/70 flex items-center justify-between gap-2 shrink-0">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span id="partnerStatusDot" class="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
              <h2 id="partnerNickHeader" class="text-xs font-extrabold text-slate-800 truncate">상대방 P</h2>
            </div>
            <p id="myNickSubHeader" class="text-[10px] font-semibold text-sky-600 truncate mt-0.5"></p>
          </div>
          <button type="button" id="leaveRoomBtn" onclick="leaveChatRoom()" class="text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/70 transition shrink-0">
            나가기
          </button>
        </div>

        <div id="chatMessages" class="flex-1 min-h-0 p-3.5 space-y-2.5 overflow-y-auto overscroll-contain bg-[#f8fbff]"></div>

        <div id="typingIndicatorBar" class="hidden px-4 py-1.5 bg-[#f8fbff] border-t border-sky-100/70 flex items-center gap-1.5 shrink-0">
          <span class="inline-flex items-center gap-0.5">
            <span class="w-1.5 h-1.5 rounded-full bg-sky-400 animate-bounce" style="animation-delay: 0ms;"></span>
            <span class="w-1.5 h-1.5 rounded-full bg-sky-400 animate-bounce" style="animation-delay: 150ms;"></span>
            <span class="w-1.5 h-1.5 rounded-full bg-sky-400 animate-bounce" style="animation-delay: 300ms;"></span>
          </span>
          <span id="typingIndicatorText" class="text-[11px] font-bold text-sky-600">상대방이 입력 중...</span>
        </div>

        <div id="chatEndedBar" class="hidden px-4 py-3 bg-sky-50 border-t border-sky-100 flex items-center justify-between gap-2 shrink-0">
          <span id="chatEndedText" class="text-xs font-bold text-slate-600">대화가 종료되었어요.</span>
          <div class="flex items-center gap-1.5">
            <button type="button" id="rematchBtn" onclick="rematchNow()" class="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold transition">
              새 트친 찾기
            </button>
            <button type="button" id="changeUnitBtn" onclick="backToLobby()" class="px-3 py-1.5 rounded-xl bg-white border border-sky-200 text-sky-800 text-xs font-bold transition">
              유닛 변경
            </button>
          </div>
        </div>

        <form id="chatInputForm" onsubmit="handleSendMessage(event)" class="p-2.5 border-t border-sky-100 bg-white flex items-center gap-2 shrink-0">
          <input type="text" id="chatInput" maxlength="300" autocomplete="off" onfocus="scrollChatToBottomDelayed()" oninput="handleChatInputTyping()" placeholder="메시지를 입력하세요..." class="flex-1 min-w-0 border border-sky-100 rounded-xl px-3.5 py-2.5 text-[16px] sm:text-xs font-medium text-slate-800 bg-sky-50/30 focus:outline-none focus:border-sky-300" />
          <button type="submit" id="sendMsgBtn" class="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold transition shrink-0">
            전송
          </button>
        </form>
      </section>
    </div>

    <!-- ================= 튕긴 트친 찾기 영역 ================= -->
    <section id="boardView" class="hidden space-y-3.5">
      <!-- 글 작성 카드 -->
      <div class="bg-white rounded-2xl p-4 border border-sky-100 soft-card space-y-3.5">
        <div class="flex items-center justify-between gap-2">
          <div class="space-y-0.5">
            <h2 id="boardHeading" class="text-sm font-extrabold text-sky-950">튕긴 트친 찾기</h2>
            <p id="boardSubheading" class="text-[11px] text-slate-500">채팅 중 튕겼거나 끊긴 상대를 찾고 댓글로 다시 이어져 보세요.</p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" id="boardRefreshBtn" onclick="refreshBoard()" class="px-2.5 py-1 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200/80 text-[11px] font-extrabold transition inline-flex items-center gap-1 cursor-pointer">
              <i id="boardRefreshIcon" class="fa-solid fa-rotate-right text-[10px]"></i>
              <span id="boardRefreshLabel">새로고침</span>
            </button>
            <span id="boardCountBadge" class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-100">
              0개 글
            </span>
          </div>
        </div>

        <!-- 선택된 유닛 기반 ~P 표시 -->
        <div class="rounded-xl bg-sky-50/80 border border-sky-100 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span id="boardNickLabel" class="text-[11px] font-bold text-slate-500 shrink-0">작성자 표시</span>
          <span id="boardNickPreview" class="text-xs font-extrabold text-sky-800 bg-white px-2.5 py-1 rounded-lg border border-sky-200/70 truncate">
            앙스타 P
          </span>
        </div>

        <!-- 내 유닛 선택 가로 바 (최대 2개) -->
        <div class="flex items-center gap-2 overflow-x-auto pb-0.5">
          <span id="boardUnitSelectHint" class="text-[11px] font-extrabold text-slate-500 shrink-0">내 유닛 (최대 2개):</span>
          <div id="boardUnitGrid" class="flex items-center gap-1.5"></div>
        </div>

        <form id="boardPostForm" onsubmit="handleCreateBoardPost(event)" class="space-y-2.5">
          <textarea id="boardContentInput" rows="2" maxlength="250" placeholder="튕기기 직전 나눈 얘기나 찾고 싶은 상대 특징을 적어 주세요." class="w-full border border-sky-100 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 bg-sky-50/30 focus:outline-none focus:border-sky-300 resize-none"></textarea>

          <p id="boardNotice" class="hidden text-[11px] font-bold text-rose-500"></p>

          <div class="flex items-center justify-end">
            <button type="submit" id="boardSubmitBtn" class="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold transition cursor-pointer">
              글 올리기
            </button>
          </div>
        </form>
      </div>

      <!-- 유닛 필터 바 -->
      <div class="bg-white rounded-2xl p-3 border border-sky-100 soft-card flex items-center gap-2 overflow-x-auto">
        <span id="boardFilterLabel" class="text-[11px] font-extrabold text-slate-500 shrink-0">필터:</span>
        <div id="boardFilterChips" class="flex items-center gap-1.5"></div>
      </div>

      <!-- 내 글 상단 고정 영역 -->
      <div id="boardMyPostList" class="space-y-2.5"></div>

      <!-- 전체/필터 게시글 + 댓글 목록 -->
      <div id="boardPostList" class="space-y-2.5"></div>
    </section>

  </main>

  <script>
    var WORKER_WS_URL = "wss://chat-server.dlsgjk12.workers.dev/ws";
    var OTHER_OPTION_KEY = "OTHER";
    var BOARD_STORAGE_KEY = "enstar_reconnect_board_v1";

    var LOGO_UNITS = [
      "fine", "Trickstar", "流星隊", "ALKALOID", "Eden", "Valkyrie",
      "2wink", "Crazy:B", "UNDEAD", "Ra*bits", "紅月", "MELLOW DEAR US",
      "Knights", "Switch", "MaM", "Special for Princess!", "Jin & Akiomi",
      OTHER_OPTION_KEY
    ];

    var MAX_SELECTED_UNITS = 2;

    var I18N = {
      ko: {
        htmlLang: "ko",
        pageTitle: "[테스트] 랜덤 앙스타 트친 찾기",
        appTitle: "[테스트] 랜덤 앙스타 트친 찾기",
        tabRandom: "1:1 랜덤 트친 찾기",
        tabBoard: "튕긴 트친 찾기",
        wsConnecting: "연결 중",
        wsConnected: "WS 연결됨",
        wsDisconnected: "재연결 중",
        onlineCount: function(n) { return "현재 접속 중 " + n + "명"; },
        lobbyHeading: "유닛을 선택해 주세요 (선택 사항 · 최대 2개)",
        lobbySubheading: '선택하지 않고 바로 시작하면 <span class="font-bold text-sky-700">「앙스타 P」</span>로 입장해요.',
        selectedUnitLabel: "대화방 닉네임",
        otherUnitLabel: "그 외",
        matchLangLabel: "매칭 언어",
        matchLangAll: "전체 (ALL)",
        matchLangSame: "같은 언어만 (KR)",
        matchingLangScopeAll: "매칭 범위: 전체 언어 (ALL)",
        matchingLangScopeSame: "매칭 범위: 한국어 (KR)만",
        defaultMyNick: "앙스타 P",
        startMatch: "랜덤 트친 찾기",
        noServerNotice: "서버에 연결하는 중이에요. 잠시 후 다시 시도해 주세요.",
        rtErrorNotice: "서버 연결이 불안정해요. 잠시 후 다시 시도해 주세요.",
        matchingUnitPrefix: "입장 닉네임: ",
        matchingHeading: "매칭할 트친을 기다리는 중이에요...",
        matchingSubheading: "다른 접속자가 매칭을 시작하면 연결됩니다. 답장이 없으면 나가기로 새 상대를 찾아보세요.",
        cancelMatch: "매칭 취소",
        defaultPartner: "상대방 P",
        myNickPrefix: "내 닉네임: ",
        leaveRoom: "나가기",
        connectedSuffix: "님과 연결되었어요!",
        roomEtiquetteTip: "답장이 없거나 불편한 대화가 이어지면 언제든 나가기를 눌러 새 상대를 찾아보세요.",
        typingText: "상대방이 입력 중...",
        partnerLeft: "상대방이 대화방을 나갔거나 연결이 끊겼어요.",
        chatEnded: "대화가 종료되었어요.",
        rematch: "새 트친 찾기",
        changeUnit: "유닛 변경",
        inputPlaceholder: "메시지를 입력하세요...",
        send: "전송",
        meTag: " (나)",
        boardHeading: "튕긴 트친 찾기",
        boardSubheading: "채팅 중 튕겼거나 끊긴 상대를 찾고 댓글로 다시 이어져 보세요.",
        boardRefresh: "새로고침",
        boardNickLabel: "작성자 표시",
        boardUnitSelectHint: "내 유닛 (최대 2개):",
        boardCount: function(n) { return n + "개 글"; },
        boardContentPlaceholder: "튕기기 직전 나눈 얘기나 찾고 싶은 상대 특징을 적어 주세요.",
        boardSubmit: "글 올리기",
        boardFilterLabel: "유닛 필터:",
        boardFilterAll: "전체",
        boardPinnedTag: "내 글 고정",
        boardEmpty: "아직 올라온 튕긴 트친 찾기 글이 없어요. 첫 글을 남겨 보세요!",
        boardDelete: "삭제",
        boardNeedContent: "내용을 입력해 주세요.",
        boardCommentPlaceholder: "상대에게 남길 댓글을 입력하세요...",
        boardCommentSubmit: "댓글 달기",
        boardCommentCount: function(n) { return "댓글 " + n + "개"; },
        boardNoComment: "아직 댓글이 없어요."
      },
      ja: {
        htmlLang: "ja",
        pageTitle: "[テスト] ランダムあんスタP友達探し",
        appTitle: "[テスト] ランダムあんスタP友達探し",
        tabRandom: "1:1 ランダム探し",
        tabBoard: "再接続P探し",
        wsConnecting: "接続中",
        wsConnected: "WS接続済",
        wsDisconnected: "再接続中",
        onlineCount: function(n) { return "オンライン " + n + "人"; },
        lobbyHeading: "ユニットを選択してください（任意・最大2つ）",
        lobbySubheading: '選択せずにそのまま始めると <span class="font-bold text-sky-700">「あんスタ P」</span> で入室します。',
        selectedUnitLabel: "トークルーム表示名",
        otherUnitLabel: "その他",
        matchLangLabel: "マッチング言語",
        matchLangAll: "すべて (ALL)",
        matchLangSame: "同じ言語のみ (JP)",
        matchingLangScopeAll: "マッチング対象: すべての言語 (ALL)",
        matchingLangScopeSame: "マッチング対象: 日本語 (JP) のみ",
        defaultMyNick: "あんスタ P",
        startMatch: "ランダムP友達探し",
        noServerNotice: "サーバーに接続中です。しばらくしてからもう一度お試しください。",
        rtErrorNotice: "接続が不安定です。しばらくしてからもう一度お試しください。",
        matchingUnitPrefix: "表示名: ",
        matchingHeading: "マッチング相手を待っています...",
        matchingSubheading: "他のユーザーがマッチングを開始すると接続されます。返信がない場合は退出して次を探せます。",
        cancelMatch: "キャンセル",
        defaultPartner: "相手 P",
        myNickPrefix: "自分の表示名: ",
        leaveRoom: "退室",
        connectedSuffix: "さんとつながりました！",
        roomEtiquetteTip: "返信が来ない場合や不快なメッセージがあった場合は、いつでも退室して新しい相手を探せます。",
        typingText: "相手が入力中...",
        partnerLeft: "相手がトークルームから退出したか、接続が切れました。",
        chatEnded: "トークが終了しました。",
        rematch: "新しい相手を探す",
        changeUnit: "ユニット変更",
        inputPlaceholder: "メッセージを入力してください...",
        send: "送信",
        meTag: " (自分)",
        boardHeading: "再接続P探し",
        boardSubheading: "通信切れや退出で離れた相手を探して、コメントでつなぎ直しましょう。",
        boardRefresh: "更新",
        boardNickLabel: "表示名",
        boardUnitSelectHint: "ユニット（最大2つ）:",
        boardCount: function(n) { return n + "件"; },
        boardContentPlaceholder: "切れる直前の話題や探している相手の特徴を書いてください。",
        boardSubmit: "投稿する",
        boardFilterLabel: "ユニット:",
        boardFilterAll: "すべて",
        boardPinnedTag: "自分の投稿",
        boardEmpty: "まだ投稿がありません。離れた相手を探す投稿を書いてみましょう！",
        boardDelete: "削除",
        boardNeedContent: "内容を入力してください。",
        boardCommentPlaceholder: "コメントを入力してください...",
        boardCommentSubmit: "送信",
        boardCommentCount: function(n) { return "コメント " + n + "件"; },
        boardNoComment: "まだコメントはありません。"
      },
      en: {
        htmlLang: "en",
        pageTitle: "[Test] Random Enstars P Finder",
        appTitle: "[Test] Random Enstars P Finder",
        tabRandom: "1:1 Random Match",
        tabBoard: "Reconnect P Finder",
        wsConnecting: "Connecting",
        wsConnected: "WS Online",
        wsDisconnected: "Reconnecting",
        onlineCount: function(n) { return n + " online"; },
        lobbyHeading: "Select units (Optional · Max 2)",
        lobbySubheading: 'Start without selecting to enter as <span class="font-bold text-sky-700">"Enstars P"</span>.',
        selectedUnitLabel: "Room Nickname",
        otherUnitLabel: "Other",
        matchLangLabel: "Match Language",
        matchLangAll: "ALL",
        matchLangSame: "Same Only (EN)",
        matchingLangScopeAll: "Matching Scope: All Languages (ALL)",
        matchingLangScopeSame: "Matching Scope: English (EN) Only",
        defaultMyNick: "Enstars P",
        startMatch: "Find Random P",
        noServerNotice: "Connecting to server. Please try again in a moment.",
        rtErrorNotice: "Connection lost. Please try again in a moment.",
        matchingUnitPrefix: "Nickname: ",
        matchingHeading: "Waiting for a P to match...",
        matchingSubheading: "You will connect once another user starts matching. If there is no reply, tap Leave to find someone else.",
        cancelMatch: "Cancel",
        defaultPartner: "Partner P",
        myNickPrefix: "My Name: ",
        leaveRoom: "Leave",
        connectedSuffix: " connected!",
        roomEtiquetteTip: "If there is no reply or you feel uncomfortable, tap Leave anytime to find another P.",
        typingText: "Partner is typing...",
        partnerLeft: "Your partner left the room or lost connection.",
        chatEnded: "Chat ended.",
        rematch: "Find New P",
        changeUnit: "Change Unit",
        inputPlaceholder: "Type a message...",
        send: "Send",
        meTag: " (You)",
        boardHeading: "Reconnect P Finder",
        boardSubheading: "Find a P you got disconnected from and reply in comments to reconnect.",
        boardRefresh: "Refresh",
        boardNickLabel: "Display Name",
        boardUnitSelectHint: "My Units (Max 2):",
        boardCount: function(n) { return n + " posts"; },
        boardContentPlaceholder: "Share what you were talking about before disconnecting.",
        boardSubmit: "Post",
        boardFilterLabel: "Unit:",
        boardFilterAll: "All",
        boardPinnedTag: "My Post",
        boardEmpty: "No reconnect posts yet. Leave a note to find your disconnected partner!",
        boardDelete: "Delete",
        boardNeedContent: "Please enter a message.",
        boardCommentPlaceholder: "Write a comment...",
        boardCommentSubmit: "Comment",
        boardCommentCount: function(n) { return n + " comments"; },
        boardNoComment: "No comments yet."
      }
    };

    var currentLang = "ko";
    var matchLangMode = "all";
    var currentTopTab = "random"; // "random" | "board"
    var currentScreen = "lobby";  // "lobby" | "matching" | "chat"
    var onlineUserCount = 0;
    var selectedUnits = [];
    var myNickname = "";
    var myClientId = "user-" + Math.random().toString(36).slice(2, 10);

    var socket = null;
    var pingInterval = null;
    var reconnectTimer = null;
    var currentRoomId = null;
    var partnerNickname = "";
    var isChatEnded = false;
    var partnerTypingHideTimer = null;
    var chatScrollTimer = null;
    var lastTypingSentAt = 0;

    var boardFilterUnit = "ALL";
    var boardPosts = [];

    function t(key, arg) {
      var dict = I18N[currentLang] || I18N.ko;
      var val = dict[key] !== undefined ? dict[key] : I18N.ko[key];
      return typeof val === "function" ? val(arg) : val;
    }

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function getUnitDisplayLabel(unitKey) {
      if (unitKey === OTHER_OPTION_KEY) return t("otherUnitLabel");
      return unitKey;
    }

    function formatSelectedLabel(units) {
      if (!units || units.length === 0) return "";
      return units.map(getUnitDisplayLabel).join(" · ");
    }

    function formatChatNickname(unitsOrLabel) {
      var label = Array.isArray(unitsOrLabel) ? formatSelectedLabel(unitsOrLabel) : String(unitsOrLabel || "");
      if (!label) return t("defaultMyNick");
      return label + " P";
    }

    function setWsBadgeStatus(status) {
      var badge = document.getElementById("wsBadge");
      if (!badge) return;
      if (status === "open") {
        badge.textContent = t("wsConnected");
        badge.className = "text-[10px] font-bold px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200";
      } else if (status === "reconnecting") {
        badge.textContent = t("wsDisconnected");
        badge.className = "text-[10px] font-bold px-2 py-1 rounded-full bg-rose-50 text-rose-600 border border-rose-200";
      } else {
        badge.textContent = t("wsConnecting");
        badge.className = "text-[10px] font-bold px-2 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200";
      }
    }

    function switchTopTab(tab) {
      currentTopTab = tab === "board" ? "board" : "random";

      var randomBtn = document.getElementById("tabRandomBtn");
      var boardBtn = document.getElementById("tabBoardBtn");
      var randomWrap = document.getElementById("randomModeWrapper");
      var boardView = document.getElementById("boardView");

      if (currentTopTab === "board") {
        randomWrap.classList.add("hidden");
        boardView.classList.remove("hidden");
        boardBtn.className = "flex-1 py-2 rounded-xl text-xs font-extrabold transition bg-sky-500 text-white shadow-2xs";
        randomBtn.className = "flex-1 py-2 rounded-xl text-xs font-extrabold transition bg-sky-50 text-sky-800 border border-sky-100 hover:bg-sky-100/70";
        loadBoardPosts();
        syncSelectionStateUI();
        renderBoardUnitGrid();
        renderBoardFilterChips();
        renderBoardPosts();
      } else {
        boardView.classList.add("hidden");
        randomWrap.classList.remove("hidden");
        randomBtn.className = "flex-1 py-2 rounded-xl text-xs font-extrabold transition bg-sky-500 text-white shadow-2xs";
        boardBtn.className = "flex-1 py-2 rounded-xl text-xs font-extrabold transition bg-sky-50 text-sky-800 border border-sky-100 hover:bg-sky-100/70";
        renderUnitButtons();
        syncSelectionStateUI();
      }
      syncChatViewportHeight();
    }

    function scrollChatToBottom() {
      var box = document.getElementById("chatMessages");
      if (!box) return;
      box.scrollTop = box.scrollHeight;
    }

    function scrollChatToBottomDelayed() {
      if (chatScrollTimer) clearTimeout(chatScrollTimer);
      chatScrollTimer = setTimeout(scrollChatToBottom, 180);
    }

    function syncChatViewportHeight() {
      var bodyEl = document.body;
      var mainEl = document.getElementById("mainContainer");
      var headerEl = document.getElementById("mainHeader");
      var chatViewEl = document.getElementById("chatView");
      if (!bodyEl || !mainEl || !chatViewEl) return;

      if (currentTopTab === "random" && currentScreen === "chat") {
        var vv = window.visualViewport;
        var availableHeight = vv ? vv.height : window.innerHeight;
        var headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 0;
        var roomHeight = Math.max(320, Math.round(availableHeight - headerHeight - 20));

        bodyEl.classList.remove("min-h-dvh");
        bodyEl.classList.add("h-dvh", "overflow-hidden");
        mainEl.classList.remove("pt-4", "pb-6");
        mainEl.classList.add("pt-2.5", "pb-2.5", "flex-1");
        chatViewEl.style.height = roomHeight + "px";
        chatViewEl.style.maxHeight = roomHeight + "px";
        scrollChatToBottom();
      } else {
        bodyEl.classList.remove("h-dvh", "overflow-hidden");
        bodyEl.classList.add("min-h-dvh");
        mainEl.classList.remove("pt-2.5", "pb-2.5");
        mainEl.classList.add("pt-4", "pb-6");
        chatViewEl.style.height = "";
        chatViewEl.style.maxHeight = "";
      }
    }

    function syncSelectionStateUI() {
      myNickname = formatChatNickname(selectedUnits);
      var previewEl = document.getElementById("unitPreview");
      if (previewEl) previewEl.textContent = myNickname;
      var boardPreviewEl = document.getElementById("boardNickPreview");
      if (boardPreviewEl) boardPreviewEl.textContent = myNickname;
    }

    function syncMatchLangModeUI() {
      var allBtn = document.getElementById("matchLangAllBtn");
      var sameBtn = document.getElementById("matchLangSameBtn");
      if (!allBtn || !sameBtn) return;

      allBtn.textContent = t("matchLangAll");
      sameBtn.textContent = t("matchLangSame");

      if (matchLangMode === "all") {
        allBtn.className = "px-2.5 py-1 rounded-md text-[11px] font-extrabold transition bg-sky-500 text-white";
        sameBtn.className = "px-2.5 py-1 rounded-md text-[11px] font-extrabold transition text-slate-600 hover:text-sky-700";
      } else {
        allBtn.className = "px-2.5 py-1 rounded-md text-[11px] font-extrabold transition text-slate-600 hover:text-sky-700";
        sameBtn.className = "px-2.5 py-1 rounded-md text-[11px] font-extrabold transition bg-sky-500 text-white";
      }

      var matchingLangInfo = document.getElementById("matchingLangInfo");
      if (matchingLangInfo) {
        matchingLangInfo.textContent = matchLangMode === "all" ? t("matchingLangScopeAll") : t("matchingLangScopeSame");
      }
    }

    function setMatchLangMode(mode) {
      if (mode !== "all" && mode !== "same") return;
      matchLangMode = mode;
      localStorage.setItem("enstar_match_lang_mode", mode);
      syncMatchLangModeUI();
      sendWs({
        type: "set_lobby",
        nick: myNickname,
        lang: currentLang,
        matchLangMode: matchLangMode
      });
    }

    function updateOnlineCountDisplay() {
      var el = document.getElementById("onlineCountText");
      if (el) el.textContent = t("onlineCount", onlineUserCount);
    }

    function updatePartnerStatusIndicator(active) {
      var dot = document.getElementById("partnerStatusDot");
      if (!dot) return;
      dot.className = active
        ? "w-2 h-2 rounded-full bg-emerald-400 shrink-0"
        : "w-2 h-2 rounded-full bg-slate-300 shrink-0";
    }

    function showPartnerTyping(isTyping) {
      var bar = document.getElementById("typingIndicatorBar");
      var textEl = document.getElementById("typingIndicatorText");
      if (!bar || !textEl) return;

      if (partnerTypingHideTimer) {
        clearTimeout(partnerTypingHideTimer);
        partnerTypingHideTimer = null;
      }

      if (isTyping && !isChatEnded) {
        textEl.textContent = t("typingText");
        bar.classList.remove("hidden");
        scrollChatToBottom();
        partnerTypingHideTimer = setTimeout(function() {
          bar.classList.add("hidden");
        }, 1800);
      } else {
        bar.classList.add("hidden");
      }
    }

    function sendWs(payload) {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(payload));
        return true;
      }
      return false;
    }

    function sendTypingSignal(isTyping) {
      if (isChatEnded || !isTyping) return;
      var now = Date.now();
      if (now - lastTypingSentAt < 900) return;
      lastTypingSentAt = now;
      sendWs({ type: "typing", isTyping: true });
    }

    function handleChatInputTyping() {
      if (isChatEnded) return;
      var input = document.getElementById("chatInput");
      var val = (input && input.value ? input.value : "").trim();
      if (val.length > 0) sendTypingSignal(true);
    }

    function applyLanguageTexts() {
      document.documentElement.lang = t("htmlLang");
      document.title = t("pageTitle");
      document.getElementById("appTitle").textContent = t("appTitle");
      document.getElementById("tabRandomLabel").textContent = t("tabRandom");
      document.getElementById("tabBoardLabel").textContent = t("tabBoard");
      document.getElementById("lobbyHeading").textContent = t("lobbyHeading");
      document.getElementById("lobbySubheading").innerHTML = t("lobbySubheading");
      document.getElementById("selectedUnitLabel").textContent = t("selectedUnitLabel");
      document.getElementById("matchLangLabel").textContent = t("matchLangLabel");
      document.getElementById("startMatchLabel").textContent = t("startMatch");
      document.getElementById("matchingHeading").textContent = t("matchingHeading");
      document.getElementById("matchingSubheading").textContent = t("matchingSubheading");
      document.getElementById("cancelMatchBtn").textContent = t("cancelMatch");
      document.getElementById("leaveRoomBtn").textContent = t("leaveRoom");
      document.getElementById("typingIndicatorText").textContent = t("typingText");
      document.getElementById("chatEndedText").textContent = t("chatEnded");
      document.getElementById("rematchBtn").textContent = t("rematch");
      document.getElementById("changeUnitBtn").textContent = t("changeUnit");
      document.getElementById("chatInput").placeholder = t("inputPlaceholder");
      document.getElementById("sendMsgBtn").textContent = t("send");

      document.getElementById("boardHeading").textContent = t("boardHeading");
      document.getElementById("boardSubheading").textContent = t("boardSubheading");
      document.getElementById("boardRefreshLabel").textContent = t("boardRefresh");
      document.getElementById("boardNickLabel").textContent = t("boardNickLabel");
      document.getElementById("boardUnitSelectHint").textContent = t("boardUnitSelectHint");
      document.getElementById("boardContentInput").placeholder = t("boardContentPlaceholder");
      document.getElementById("boardSubmitBtn").textContent = t("boardSubmit");
      document.getElementById("boardFilterLabel").textContent = t("boardFilterLabel");

      if (socket && socket.readyState === WebSocket.OPEN) {
        setWsBadgeStatus("open");
      } else if (socket && socket.readyState === WebSocket.CONNECTING) {
        setWsBadgeStatus("connecting");
      } else {
        setWsBadgeStatus("reconnecting");
      }

      renderUnitButtons();
      renderBoardUnitGrid();
      syncSelectionStateUI();
      syncMatchLangModeUI();
      renderBoardFilterChips();
      renderBoardPosts();

      document.getElementById("matchingMyUnit").textContent = t("matchingUnitPrefix") + myNickname;
      document.getElementById("myNickSubHeader").textContent = t("myNickPrefix") + myNickname;
      document.getElementById("partnerNickHeader").textContent = partnerNickname || t("defaultPartner");
      updateOnlineCountDisplay();
    }

    function changeLanguage(lang) {
      if (!I18N[lang]) return;
      currentLang = lang;
      localStorage.setItem("enstar_chat_lang", lang);
      applyLanguageTexts();
      if (currentScreen === "matching") {
        sendWs({
          type: "join_queue",
          nick: myNickname,
          lang: currentLang,
          matchLangMode: matchLangMode
        });
      } else {
        sendWs({
          type: "set_lobby",
          nick: myNickname,
          lang: currentLang,
          matchLangMode: matchLangMode
        });
      }
    }

    function setLobbyNotice(msg) {
      var el = document.getElementById("lobbyNotice");
      if (!el) return;
      if (!msg) {
        el.textContent = "";
        el.classList.add("hidden");
      } else {
        el.textContent = msg;
        el.classList.remove("hidden");
      }
    }

    function renderUnitButtons() {
      var grid = document.getElementById("unitGrid");
      if (!grid) return;
      var html = "";

      LOGO_UNITS.forEach(function(unit) {
        var idx = selectedUnits.indexOf(unit);
        var isSelected = idx !== -1;
        var badgeText = isSelected ? (idx + 1) : "";
        var displayLabel = getUnitDisplayLabel(unit);

        html +=
          '<button type="button" onclick="selectUnit(\'' + unit.replace(/'/g, "\\'") + '\')" class="px-3.5 py-2.5 rounded-xl border text-left transition flex items-center justify-between ' +
          (isSelected
            ? "bg-sky-500 text-white border-sky-500 shadow-2xs"
            : "bg-sky-50/40 hover:bg-sky-50 text-slate-700 border-sky-100") +
          '">' +
            '<span class="text-xs font-extrabold truncate">' + escapeHtml(displayLabel) + "</span>" +
            (isSelected
              ? '<span class="ml-1.5 inline-flex items-center gap-1 shrink-0 text-[10px] font-extrabold bg-white/20 px-1.5 py-0.5 rounded-md">' + badgeText + ' <i class="fa-solid fa-check text-[9px]"></i></span>'
              : "") +
          "</button>";
      });

      grid.innerHTML = html;
    }

    function renderBoardUnitGrid() {
      var grid = document.getElementById("boardUnitGrid");
      if (!grid) return;
      var html = "";

      LOGO_UNITS.forEach(function(unit) {
        var idx = selectedUnits.indexOf(unit);
        var isSelected = idx !== -1;
        var badgeText = isSelected ? (idx + 1) : "";
        var displayLabel = getUnitDisplayLabel(unit);

        html +=
          '<button type="button" onclick="selectUnit(\'' + unit.replace(/'/g, "\\'") + '\')" class="px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 transition inline-flex items-center gap-1 ' +
          (isSelected
            ? "bg-sky-500 text-white"
            : "bg-sky-50 text-slate-600 border border-sky-100 hover:bg-sky-100/70") +
          '">' +
            "<span>" + escapeHtml(displayLabel) + "</span>" +
            (isSelected ? '<span class="text-[10px] opacity-90">(' + badgeText + ")</span>" : "") +
          "</button>";
      });

      grid.innerHTML = html;
    }

    function selectUnit(unit) {
      setLobbyNotice("");
      var existingIdx = selectedUnits.indexOf(unit);

      if (existingIdx !== -1) {
        selectedUnits.splice(existingIdx, 1);
      } else {
        if (selectedUnits.length >= MAX_SELECTED_UNITS) {
          selectedUnits.shift();
        }
        selectedUnits.push(unit);
      }

      renderUnitButtons();
      renderBoardUnitGrid();
      syncSelectionStateUI();
      sendWs({
        type: "set_lobby",
        nick: myNickname,
        lang: currentLang,
        matchLangMode: matchLangMode
      });
    }

    function showScreen(screen) {
      currentScreen = screen;
      document.getElementById("lobbyView").classList.toggle("hidden", screen !== "lobby");
      document.getElementById("matchingView").classList.toggle("hidden", screen !== "matching");
      document.getElementById("chatView").classList.toggle("hidden", screen !== "chat");
      syncChatViewportHeight();
    }

    function appendSystemMessage(text) {
      var box = document.getElementById("chatMessages");
      var div = document.createElement("div");
      div.className = "text-center py-1";
      div.innerHTML = '<span class="inline-block text-[10px] font-bold text-slate-500 bg-white/90 border border-sky-100 px-2.5 py-1 rounded-full">' + escapeHtml(text) + "</span>";
      box.appendChild(div);
      scrollChatToBottom();
    }

    function appendChatMessage(senderNick, text, isMine) {
      var box = document.getElementById("chatMessages");
      var wrapper = document.createElement("div");
      wrapper.className = isMine ? "flex flex-col items-end" : "flex flex-col items-start";

      var nameEl = document.createElement("span");
      nameEl.className = "text-[10px] font-bold text-slate-400 px-1 mb-0.5";
      nameEl.textContent = isMine ? (senderNick + t("meTag")) : senderNick;

      var bubble = document.createElement("div");
      bubble.className = isMine
        ? "max-w-[78%] px-3.5 py-2 rounded-2xl rounded-tr-sm bg-sky-500 text-white text-xs font-medium break-words shadow-2xs"
        : "max-w-[78%] px-3.5 py-2 rounded-2xl rounded-tl-sm bg-white border border-sky-100 text-slate-700 text-xs font-medium break-words shadow-2xs";
      bubble.textContent = text;

      wrapper.appendChild(nameEl);
      wrapper.appendChild(bubble);
      box.appendChild(wrapper);
      scrollChatToBottom();
    }

    function enterChatRoom(roomId, peerNick) {
      currentRoomId = roomId;
      partnerNickname = peerNick || t("defaultPartner");
      isChatEnded = false;
      lastTypingSentAt = 0;

      if (currentTopTab !== "random") {
        switchTopTab("random");
      }

      document.getElementById("partnerNickHeader").textContent = partnerNickname;
      document.getElementById("myNickSubHeader").textContent = t("myNickPrefix") + myNickname;
      document.getElementById("chatMessages").innerHTML = "";
      document.getElementById("chatEndedBar").classList.add("hidden");
      document.getElementById("chatInputForm").classList.remove("hidden");
      document.getElementById("chatInput").disabled = false;
      document.getElementById("sendMsgBtn").disabled = false;
      document.getElementById("chatInput").value = "";
      showPartnerTyping(false);
      updatePartnerStatusIndicator(true);

      showScreen("chat");
      appendSystemMessage(partnerNickname + t("connectedSuffix"));
      appendSystemMessage(t("roomEtiquetteTip"));
    }

    function markChatEnded(reasonText) {
      if (isChatEnded) return;
      isChatEnded = true;
      showPartnerTyping(false);
      updatePartnerStatusIndicator(false);
      appendSystemMessage(reasonText || t("partnerLeft"));
      document.getElementById("chatEndedBar").classList.remove("hidden");
      document.getElementById("chatInputForm").classList.add("hidden");
      document.getElementById("chatInput").disabled = true;
      document.getElementById("sendMsgBtn").disabled = true;
      scrollChatToBottom();
    }

    function startMatching() {
      setLobbyNotice("");
      syncSelectionStateUI();
      document.getElementById("matchingMyUnit").textContent = t("matchingUnitPrefix") + myNickname;
      syncMatchLangModeUI();

      if (!socket || socket.readyState !== WebSocket.OPEN) {
        connectWebSocket();
        setLobbyNotice(t("noServerNotice"));
        return;
      }

      showScreen("matching");
      sendWs({
        type: "join_queue",
        nick: myNickname,
        lang: currentLang,
        matchLangMode: matchLangMode
      });
    }

    function cancelMatching() {
      sendWs({ type: "cancel_queue" });
      showScreen("lobby");
    }

    function leaveChatRoom() {
      sendWs({ type: "leave_room" });
      currentRoomId = null;
      partnerNickname = "";
      showScreen("lobby");
    }

    function rematchNow() {
      syncSelectionStateUI();
      document.getElementById("matchingMyUnit").textContent = t("matchingUnitPrefix") + myNickname;
      syncMatchLangModeUI();
      currentRoomId = null;
      partnerNickname = "";
      showScreen("matching");
      sendWs({
        type: "rematch",
        nick: myNickname,
        lang: currentLang,
        matchLangMode: matchLangMode
      });
    }

    function backToLobby() {
      sendWs({ type: "set_lobby", nick: myNickname, lang: currentLang, matchLangMode: matchLangMode });
      currentRoomId = null;
      partnerNickname = "";
      showScreen("lobby");
    }

    function handleSendMessage(event) {
      event.preventDefault();
      if (isChatEnded) return;
      var input = document.getElementById("chatInput");
      var text = (input.value || "").trim();
      if (!text) return;

      var ok = sendWs({ type: "chat_msg", text: text });
      if (!ok) {
        setLobbyNotice(t("rtErrorNotice"));
        return;
      }

      input.value = "";
      appendChatMessage(myNickname, text, true);
      input.focus();
    }

    /* ================= 튕긴 트친 찾기 + 내 글 상단 고정 + 댓글 로직 ================= */
    function loadBoardPosts() {
      try {
        var raw = localStorage.getItem(BOARD_STORAGE_KEY);
        var parsed = raw ? JSON.parse(raw) : [];
        boardPosts = Array.isArray(parsed)
          ? parsed.map(function(p) {
              return Object.assign({}, p, {
                comments: Array.isArray(p.comments) ? p.comments : []
              });
            })
          : [];
      } catch (e) {
        boardPosts = [];
      }
    }

    function saveBoardPosts() {
      try {
        localStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(boardPosts));
      } catch (e) {}
    }

    function refreshBoard() {
      var icon = document.getElementById("boardRefreshIcon");
      if (icon) {
        icon.classList.add("fa-spin");
        setTimeout(function() {
          icon.classList.remove("fa-spin");
        }, 350);
      }
      loadBoardPosts();
      renderBoardPosts();
    }

    function setBoardNotice(msg) {
      var el = document.getElementById("boardNotice");
      if (!el) return;
      if (!msg) {
        el.textContent = "";
        el.classList.add("hidden");
      } else {
        el.textContent = msg;
        el.classList.remove("hidden");
      }
    }

    function renderBoardFilterChips() {
      var wrap = document.getElementById("boardFilterChips");
      if (!wrap) return;
      var options = ["ALL"].concat(LOGO_UNITS);
      var html = "";

      options.forEach(function(opt) {
        var active = boardFilterUnit === opt;
        var label = opt === "ALL" ? t("boardFilterAll") : getUnitDisplayLabel(opt);
        html +=
          '<button type="button" onclick="setBoardFilter(\'' + opt.replace(/'/g, "\\'") + '\')" class="px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 transition ' +
          (active
            ? "bg-sky-500 text-white"
            : "bg-sky-50 text-slate-600 border border-sky-100 hover:bg-sky-100/70") +
          '">' + escapeHtml(label) + "</button>";
      });

      wrap.innerHTML = html;
    }

    function setBoardFilter(unitKey) {
      boardFilterUnit = unitKey;
      renderBoardFilterChips();
      renderBoardPosts();
    }

    function buildPostCardHtml(post, isPinnedMine) {
      var isMine = post.authorId === myClientId;
      var postUnits = Array.isArray(post.units) && post.units.length ? post.units : [post.unit || OTHER_OPTION_KEY];
      var unitBadgeText = formatSelectedLabel(postUnits) || getUnitDisplayLabel(OTHER_OPTION_KEY);
      var comments = Array.isArray(post.comments) ? post.comments : [];

      var commentsHtml = "";
      if (!comments.length) {
        commentsHtml =
          '<p class="text-[11px] text-slate-400 py-1">' + escapeHtml(t("boardNoComment")) + "</p>";
      } else {
        comments.forEach(function(c) {
          commentsHtml +=
            '<div class="bg-sky-50/70 border border-sky-100/80 rounded-xl px-3 py-2 space-y-0.5">' +
              '<div class="text-[10px] font-extrabold text-sky-800">' + escapeHtml(c.authorNick || t("defaultMyNick")) + "</div>" +
              '<div class="text-xs text-slate-700 whitespace-pre-wrap break-words">' + escapeHtml(c.text) + "</div>" +
            "</div>";
        });
      }

      var cardBorderClass = isPinnedMine
        ? "bg-sky-50/60 rounded-2xl p-4 border-2 border-sky-300 soft-card space-y-3"
        : "bg-white rounded-2xl p-4 border border-sky-100 soft-card space-y-3";

      return (
        '<article class="' + cardBorderClass + '">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<div class="flex items-center gap-1.5 min-w-0 flex-wrap">' +
              (isPinnedMine
                ? '<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 shrink-0"><i class="fa-solid fa-thumbtack mr-0.5 text-[9px]"></i>' + escapeHtml(t("boardPinnedTag")) + "</span>"
                : "") +
              '<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-sky-100 text-sky-800 shrink-0">' + escapeHtml(unitBadgeText) + "</span>" +
              '<span class="text-xs font-extrabold text-slate-800 truncate">' + escapeHtml(post.nick) + "</span>" +
            "</div>" +
            (isMine
              ? '<button type="button" onclick="deleteBoardPost(\'' + post.id + '\')" class="text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/70 shrink-0 transition cursor-pointer">' + escapeHtml(t("boardDelete")) + "</button>"
              : "") +
          "</div>" +
          '<p class="text-xs text-slate-700 whitespace-pre-wrap break-words">' + escapeHtml(post.content) + "</p>" +
          '<div class="pt-2 border-t border-sky-100/80 space-y-2">' +
            '<div class="text-[10px] font-extrabold text-slate-500">' + escapeHtml(t("boardCommentCount", comments.length)) + "</div>" +
            '<div class="space-y-1.5">' + commentsHtml + "</div>" +
            '<form onsubmit="handleAddBoardComment(event, \'' + post.id + '\')" class="flex items-center gap-1.5 pt-1">' +
              '<input type="text" id="commentInput-' + post.id + '" maxlength="200" placeholder="' + escapeHtml(t("boardCommentPlaceholder")) + '" class="flex-1 min-w-0 border border-sky-100 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 bg-sky-50/30 focus:outline-none focus:border-sky-300" />' +
              '<button type="submit" class="px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-[11px] font-extrabold transition shrink-0 cursor-pointer">' + escapeHtml(t("boardCommentSubmit")) + "</button>" +
            "</form>" +
          "</div>" +
        "</article>"
      );
    }

    function renderBoardPosts() {
      var myListEl = document.getElementById("boardMyPostList");
      var listEl = document.getElementById("boardPostList");
      var countBadge = document.getElementById("boardCountBadge");
      if (!myListEl || !listEl) return;

      var myPosts = boardPosts.filter(function(p) {
        return p.authorId === myClientId;
      });

      var otherFiltered = boardPosts.filter(function(p) {
        if (p.authorId === myClientId) return false;
        if (boardFilterUnit === "ALL") return true;
        var postUnits = Array.isArray(p.units) && p.units.length ? p.units : [p.unit || OTHER_OPTION_KEY];
        return postUnits.indexOf(boardFilterUnit) !== -1;
      });

      if (countBadge) {
        countBadge.textContent = t("boardCount", myPosts.length + otherFiltered.length);
      }

      var myHtml = "";
      myPosts.forEach(function(post) {
        myHtml += buildPostCardHtml(post, true);
      });
      myListEl.innerHTML = myHtml;

      if (!otherFiltered.length && !myPosts.length) {
        listEl.innerHTML =
          '<div class="bg-white rounded-2xl p-6 border border-sky-100 soft-card text-center text-xs font-bold text-slate-400">' +
          escapeHtml(t("boardEmpty")) +
          "</div>";
        return;
      }

      var otherHtml = "";
      otherFiltered.forEach(function(post) {
        otherHtml += buildPostCardHtml(post, false);
      });
      listEl.innerHTML = otherHtml;
    }

    function handleCreateBoardPost(event) {
      event.preventDefault();
      setBoardNotice("");

      var contentInput = document.getElementById("boardContentInput");
      var content = (contentInput.value || "").trim();
      if (!content) {
        setBoardNotice(t("boardNeedContent"));
        contentInput.focus();
        return;
      }

      syncSelectionStateUI();
      var postUnits = selectedUnits.length ? selectedUnits.slice(0, MAX_SELECTED_UNITS) : [];

      var post = {
        id: "post-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
        authorId: myClientId,
        nick: myNickname,
        units: postUnits,
        unit: postUnits[0] || OTHER_OPTION_KEY,
        content: content,
        comments: [],
        createdAt: Date.now()
      };

      boardPosts.unshift(post);
      boardPosts = boardPosts.slice(0, 50);
      saveBoardPosts();
      renderBoardPosts();

      contentInput.value = "";
    }

    function handleAddBoardComment(event, postId) {
      event.preventDefault();
      var input = document.getElementById("commentInput-" + postId);
      if (!input) return;
      var text = (input.value || "").trim();
      if (!text) return;

      syncSelectionStateUI();

      for (var i = 0; i < boardPosts.length; i++) {
        if (boardPosts[i].id === postId) {
          if (!Array.isArray(boardPosts[i].comments)) {
            boardPosts[i].comments = [];
          }
          boardPosts[i].comments.push({
            id: "cmt-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 5),
            authorId: myClientId,
            authorNick: myNickname,
            text: text,
            createdAt: Date.now()
          });
          break;
        }
      }

      saveBoardPosts();
      renderBoardPosts();
    }

    function deleteBoardPost(postId) {
      boardPosts = boardPosts.filter(function(p) { return p.id !== postId; });
      saveBoardPosts();
      renderBoardPosts();
    }

    /* ================= WebSocket 연결 처리 ================= */
    function handleServerMessage(msg) {
      if (!msg || !msg.type) return;

      if (msg.type === "online_count") {
        onlineUserCount = Number(msg.count || 0);
        updateOnlineCountDisplay();
        return;
      }

      if (msg.type === "matched") {
        enterChatRoom(msg.roomId, msg.partnerNick);
        return;
      }

      if (msg.type === "chat_msg") {
        showPartnerTyping(false);
        appendChatMessage(msg.senderNick || partnerNickname || t("defaultPartner"), msg.text || "", false);
        return;
      }

      if (msg.type === "typing") {
        showPartnerTyping(Boolean(msg.isTyping));
        return;
      }

      if (msg.type === "peer_left") {
        markChatEnded(t("partnerLeft"));
      }
    }

    function connectWebSocket() {
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
        return;
      }
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }

      setWsBadgeStatus("connecting");

      var wsUrl = WORKER_WS_URL
        + "?clientId=" + encodeURIComponent(myClientId)
        + "&nick=" + encodeURIComponent(myNickname || t("defaultMyNick"))
        + "&lang=" + encodeURIComponent(currentLang)
        + "&matchLangMode=" + encodeURIComponent(matchLangMode);

      socket = new WebSocket(wsUrl);

      socket.addEventListener("open", function() {
        setWsBadgeStatus("open");
        setLobbyNotice("");

        if (pingInterval) clearInterval(pingInterval);
        pingInterval = setInterval(function() {
          sendWs({ type: "ping" });
        }, 25000);

        if (currentScreen === "matching") {
          sendWs({
            type: "join_queue",
            nick: myNickname,
            lang: currentLang,
            matchLangMode: matchLangMode
          });
        } else if (currentScreen === "lobby") {
          sendWs({
            type: "set_lobby",
            nick: myNickname,
            lang: currentLang,
            matchLangMode: matchLangMode
          });
        }
      });

      socket.addEventListener("message", function(event) {
        try {
          var data = JSON.parse(event.data);
          handleServerMessage(data);
        } catch (e) {}
      });

      socket.addEventListener("close", function() {
        setWsBadgeStatus("reconnecting");
        if (pingInterval) {
          clearInterval(pingInterval);
          pingInterval = null;
        }
        reconnectTimer = setTimeout(connectWebSocket, 2000);
      });

      socket.addEventListener("error", function() {});
    }

    window.addEventListener("resize", syncChatViewportHeight);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", syncChatViewportHeight);
    }

    var savedLang = localStorage.getItem("enstar_chat_lang");
    if (savedLang && I18N[savedLang]) currentLang = savedLang;

    var savedMatchLangMode = localStorage.getItem("enstar_match_lang_mode");
    if (savedMatchLangMode === "all" || savedMatchLangMode === "same") {
      matchLangMode = savedMatchLangMode;
    }

    loadBoardPosts();
    document.getElementById("langSelect").value = currentLang;
    applyLanguageTexts();
    showScreen("lobby");
    connectWebSocket();
  </script>
</body>
</html>
