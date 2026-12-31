# 옥상 농구부

체육관 없는 고등학교 농구부를 키워 전국대회에 나가는 육성 게임입니다. 브라우저에서 바로 됩니다.

- 하기: https://dltkdwhdhkd-design.github.io/rooftop-hoops/
- 그림 그릴 때: [우리 부원 기획서](외형_기획서.md), [상대 선수 기획서](외형_기획서_상대.md), **[남은 그림 전체 기획서](외형_기획서_나머지.md)**(배경, 아이콘, 장면, 카드)

| 파일 | 내용 |
|---|---|
| `data.js` | 부원, 상점, 캡슐, 사건, 이야기, 숫자. 대부분 여기서 고칩니다 |
| `players.js` | 다른 학교 40곳과 선수 명단. 한 줄이 한 명입니다 |
| `pool.js` | 상대 팀 구성, 스카우트 |
| `run.js` | 시즌 훈련 계산 |
| `match.js` | 경기 계산 |
| `meta.js` | 저장, 모집, 보상 |
| `body3d.js` | 3D 몸. `art/body.bin`(블렌더에서 깎은 몸, 유니폼, 신발)을 뼈대로 움직이고, `art/heads`의 입체 머리(그림에서 깎은 머리카락, 공용 얼굴과 귀)를 얹습니다 |
| `tools/build_head.py` | 머리 그림(`art/parts`)에서 입체 머리를 만드는 도구. 새 머리 그림을 넣으면 `python3 tools/build_head.py 이름`을 한 번 돌립니다 |
| `tools/build_body.py` | 몸을 깎는 도구. `pip install bpy scikit-image scipy` 뒤 `python3 tools/build_body.py art/body.bin` |
| `parts.js` | 머리 그림을 관리합니다. 3D가 안 되는 기기에서는 그림 부품 SD로 대신 그립니다 |
| `tools/cut_parts.py` | [SD 부품 기획서](외형_기획서_SD.md)대로 그린 시트를 잘라 넣습니다 |
| `extra.js` | 배경, 관중, 골대, 소품, 아이콘, 장면, 카드 그림. `art/x`에 그림이 있으면 쓰고 없으면 코드로 그린 그림이 나옵니다 |
| `tools/add_art.py` | 그림 폴더를 통째로 넣는 도구. `python3 tools/add_art.py 폴더` |
| `sd.js` | 동작 계산과 입체 SD 캐릭터(머리·몸·유니폼·소품·동작). 일러스트가 없을 때 나오는 상반신과 얼굴도 여기서 그립니다 |
| `art.js` | 동작 표, 앞머리 모양 표, 배경, 일러스트 불러오기. 입체가 안 되는 기기용 평면 캐릭터도 있습니다 |
| `scene.js` `season.js` `ui.js` | 화면 |

`tools/make_players.py`는 명단을 처음 만들 때 쓴 도구입니다. 다시 돌리면 `players.js`에서 직접 고친 내용이 사라집니다.
