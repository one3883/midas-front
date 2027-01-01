# 뒤틀린 자 새 그림 · 새 대기 16장과 공격 8장

이 파일은 `node scripts/gen-twisted-prompts.mjs`가 만든다. 손으로 고치지 말고 스크립트를 고친다. 적는 법은 [미드저니 프롬프트 적는 법](../midjourney-guide.md)에 있다. 보스는 [따로](prompts-bosses.md) 있다.

방향은 **기괴한 기사**다. 판금 갑옷 기사인데 어딘가 하나가 끔찍하게 잘못되었다. **그림을 재질과 짝짓지 않는다.** 여러 뒤틀린 자가 돌려 쓰므로 생김새만 서로 다르면 된다(2027-01-01 사용자 결정). 살이 뭉개진 괴물과 짐승 체형으로 그린 안은 버렸다. 생김새와 무기는 제안이다.

대기 그림을 다 뽑은 것: 1 이빨 투구 기사 · 2 긴 목 기사 · 3 가슴 머리 기사 · 4 배 입 기사 · 5 손 망토 기사 · 6 꽃 투구 여기사 · 7 얼굴 갑옷 기사 · 8 제 투구를 든 기사. 오려서 게임에 넣었다(`scripts/build-twisted-art.mjs`).

## 모두 지키는 것

- 투구와 판금 갑옷을 갖춘 기사 형상이다. 기괴한 점은 기사마다 하나씩 크게 넣는다.
- 특정 재질(기름·진흙·수정 등)로 보이는 표현을 넣지 않는다. 색만 저마다 다르게 한다.
- 덩치와 자세, 투구, 무기가 된 부위가 모두 다르다. 검게 칠해도 누군지 알아본다.
- 살아 있는 사람 얼굴은 보이지 않는다. 얼굴은 보스에게만 남긴다.
- 만든 갑옷을 입은 것이 아니라 몸이 갑옷이 되었다. 끈·버클·못·사슬이 크게 보이면 버린다(1번은 예외).
- 빛나지 않는다(핵심 규칙 47).

## 쓰는 법

1. 상자 하나를 통째로 붙여 넣는다. 스타일 칸과 편집 칸은 비워 둔다. 화풍과 참고 그림 주소가 글 끝에 있다.
2. 고를 때 볼 것: 왼쪽을 본다, 몸이 잘리지 않았다, 바닥과 그림자가 없다, 작게 줄여도 윤곽으로 알아본다, 빛나지 않는다. 공격 그림은 대기 그림과 같은 기사인지도 본다.
3. 받은 이름 그대로 `art/combat/twisted/src/`에 넣는다. 앞말은 붙이지 않아도 된다. 이름 속 작업 번호로 그림을 찾으므로 뒤쪽을 지우지 않는다.

## 새 대기 그림

17~24번은 2027-01-01에 뽑아 게임에 넣었다. 남은 것은 9~16번이다.

### 9. 큰 투구 기사 → 받은 이름 앞에 `big-helm-`

투구: 몸통만 한 투구 · 무기: 눈구멍에서 나온 두 팔

기괴한 점: 투구가 너무 커져 윗몸을 통째로 삼켰고, 팔이 눈구멍 밖으로 나와 있다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a short squat knight in dull copper brown plate, one colossal closed great helm has swallowed the entire upper body down to the hips, two strong armored arms stick out through the torn visor slit, one hand drags a short broken lance, only thick short armored legs below the helm, a small ragged plume on top, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 10. 꺾인 허리 기사 → 받은 이름 앞에 `bent-back-`

투구: 거꾸로 매달린 투구 · 무기: 머리 위로 넘어간 두 갈고리 검

기괴한 점: 허리가 뒤로 완전히 꺾여 머리가 거꾸로 매달린 채 걷는다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a thin knight in chalk white plate with black gaps between the plates, the spine is snapped so far backward that the torso hangs upside down behind the hips like an arch, the closed helmet dangles upside down near the back of the knees, both arms bend back over the body and point two hooked swords to the left, the long armored legs walk forward to the left normally, a torn black waist cloth, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 11. 가위 팔 기사 → 받은 이름 앞에 `shears-`

투구: 좁은 외눈 투구 · 무기: 두 팔이 합쳐진 큰 가위

기괴한 점: 두 팔이 팔꿈치에서 하나로 붙어 사람만 한 가위가 되었다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a tall angular knight in blackened steel plate with a torn mustard yellow surcoat, both arms have merged together at the elbows into one single enormous pair of iron shears as long as the whole body, held open and pointing down to the left, narrow tall helmet with one round eye hole, shoulders pulled forward by the weight, wide braced legs, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 12. 늘어난 팔 기사 → 받은 이름 앞에 `whip-arm-`

투구: 매끈한 물방울꼴 투구 · 무기: 채찍처럼 늘어난 팔과 주먹

기괴한 점: 한 팔이 팔 갑옷 수십 마디로 늘어나 바닥에 똬리를 튼다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a lopsided knight in dark teal plate, the left arm has grown endlessly long, made of dozens of repeating elbow plates like a segmented whip, it loops and coils beside the feet and ends in one large armored fist lying to the left, the other arm is a short shrivelled stump under a big round pauldron, smooth teardrop helmet with a thin slit, the body leans away from the heavy arm, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 13. 투구 탑 기사 → 받은 이름 앞에 `helm-tower-`

투구: 층층이 쌓인 투구 여섯 · 무기: 아주 긴 미늘창

기괴한 점: 투구 위에 투구가 또 자라 휘청이는 탑이 되었다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a narrow stooping knight in dull moss olive plate with a dirty white tabard, six different closed helmets grow out of each other in one tall crooked swaying stack where the head should be, every visor slit is black and empty, one hand steadies the stack, the other hand leans on a very tall rusty halberd, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 11:16 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 14. 기도하는 기사 → 받은 이름 앞에 `praying-`

투구: 푹 숙인 두건 투구 · 무기: 맞잡은 채 굳은 두 손

기괴한 점: 기도하던 두 손이 하나로 붙어 몸보다 큰 쇠망치가 되었다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a kneeling knight in ash grey plate with a torn ochre tabard, both hands are clasped in prayer and have fused together into one gigantic knot of armored fingers bigger than the torso, resting on the floor to the left like a hammer head, the hooded helmet is bowed so low that it touches the fused hands, long plates trail behind the knees like a robe, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 15. 새장 가슴 기사 → 받은 이름 앞에 `cage-chest-`

투구: 자물쇠 모양 투구 · 무기: 갈고리 달린 긴 봉

기괴한 점: 가슴이 쇠창살 새장이고, 안에서 누군가의 두 손이 창살을 붙잡고 있다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a broad upright knight in rusty orange brown plate, the whole torso has become a large round empty cage of bent iron bars, two thin armored hands reach from the black inside of the cage and grip the bars, a heavy padlock-shaped helmet sits on top, thick shoulders, one arm holds a long pole with a jailer hook pointing left, the other arm is wrapped around the cage to hold it shut, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 16. 머리카락 여기사 → 받은 이름 앞에 `hair-visor-`

투구: 눈구멍에서 머리카락이 쏟아지는 투구 · 무기: 머리카락을 꼬아 만든 창

기괴한 점: 투구 틈에서 쇠 머리카락이 끝없이 흘러나와 몸을 감고 창이 되었다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a tall elegant female knight in pale violet grey plate, endless long strands of dark wire-like hair pour out of the visor slit of her closed helmet down to the floor, the hair wraps around her waist and right arm and twists together into one long sharp spear pointing to the left, more hair drags far behind her like a train, the left hand holds the helmet as if it hurts, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 17. 등 촉수 기사 → 받은 이름 앞에 `back-claws-`

투구: 한쪽 눈구멍만 뚫린, 이를 드러낸 투구 · 무기: 등에서 돋은 검붉은 촉수 넷

기괴한 점: 허리 뒤에서 비늘 덮인 굵은 촉수 넷이 갑옷을 찢고 나왔다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a slim agile knight in black plate, crouching low like a predator about to pounce, four huge muscular tentacles covered in dark crimson scales burst out of the lower back through the torn backplate, they arch high over the shoulders and all four sharp tips point to the left, the closed helmet has only one eye hole and a visor shaped like bare clenched teeth, clawed gauntlets spread open, short torn black cape, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 18. 외날개 기사 → 받은 이름 앞에 `blade-wing-`

투구: 부리처럼 뾰족한 가면 투구 · 무기: 한 팔을 감싼 검붉은 큰 칼날

기괴한 점: 한쪽 어깨에서만 칼날 깃이 날개처럼 돋고, 그 줄기가 팔을 감아 칼이 되었다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a tall lean asymmetric knight in dark charcoal plate, from the right shoulder blade only grows one huge ragged wing made of jagged dark crimson shards like broken blades, thick sinewy strands from the same shoulder wrap around the left arm and harden into one massive curved organic blade longer than the leg, pointing to the left, smooth pointed mask-like helmet with a single narrow eye slit, the other arm hangs thin and limp, leaning forward in a hunting stride, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 19. 꼬리 칼 기사 → 받은 이름 앞에 `tail-blade-`

투구: 턱이 갈라진 매끈한 투구 · 무기: 세 갈래로 갈라진 거대한 꼬리

기괴한 점: 꼬리뼈에서 몸보다 긴 꼬리가 자라 머리 위로 넘어온다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a lean knight in dark slate blue plate, one single enormous thick armored tail grows from the base of the spine, longer than the whole body, it curls up behind the back and over the head like a scorpion tail and splits at the end into three heavy dark crimson cleaver blades pointing to the left, smooth helmet with a split lower jaw, both clawed gauntlets hang loose, low wide fighting stance, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 20. 어깨 송곳 기사 → 받은 이름 앞에 `shoulder-drill-`

투구: 어깨에 파묻힌 낮은 투구 · 무기: 한 팔을 삼킨 나선 송곳

기괴한 점: 어깨뼈 밑에서 나온 덩어리가 한 팔은 송곳, 한 팔은 방패로 삼켰다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a heavy stocky knight in dark iron plate, a massive dark wine red growth pours out from under the shoulder blades and swallows both arms, the left arm has become one gigantic spiral drill lance twisted like a horn and pointing to the left, the right arm is buried inside a thick layered slab like a shield of hardened muscle, low flat helmet sunk between the shoulders with a row of small slits, feet planted wide, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 21. 지네 기사 → 받은 이름 앞에 `centipede-`

투구: 얼굴 반쪽만 덮은 부리 가면 투구 · 무기: 등에서 나온 지네 두 마리

기괴한 점: 등에서 마디마다 갈고리 다리가 달린 지네 몸통 둘이 나와 몸을 감는다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a thin hunched knight in bone white and black plate, two very long segmented centipede bodies with rows of hooked blade legs grow out of the lower back, one coils around the torso and the other rears up high above the head with its pincers pointing to the left, a long beaked mask helmet covers the face, black empty eye hole, long thin arms with claws nearly touching the floor, insane twisted posture, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 22. 쌍날개 여기사 → 받은 이름 앞에 `twin-wings-`

투구: 토끼 귀처럼 긴 깃이 선 가면 투구 · 무기: 두 어깨의 칼날 깃

기괴한 점: 두 어깨에서 찢어진 불꽃 모양의 칼날 날개가 돋아 깃을 화살처럼 세운다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a small agile female knight in dark plum plate, two large ragged wings burst out of both shoulder blades, made of hundreds of sharp dull violet and crimson crystal shards swept back like torn flames, the front rows of shards bristle and aim to the left like arrows ready to fire, smooth mask helmet with two long upright crests, short torn coat tails, one knee raised, about to spring, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 23. 부엉이 기사 → 받은 이름 앞에 `owl-grin-`

투구: 크게 웃는 둥근 투구 · 무기: 두 팔 끝의 넓은 칼

기괴한 점: 등과 어깨가 깃 같은 가시로 뒤덮였고 투구가 귀까지 찢어져 웃는다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a towering hulking knight, the whole body is covered by a second overgrown armor of dark grey and dull crimson spikes layered like owl feathers, a huge mane of long spikes rises from the back and shoulders, big round helmet with two wide empty eye holes and a grin of long metal teeth torn from ear to ear, both forearms end in broad heavy curved blades, slim waist, bent knees, head tilted to the side, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

### 24. 반쯤 먹힌 기사 → 받은 이름 앞에 `half-eaten-`

투구: 반은 멀쩡하고 반은 이빨 난 투구 · 무기: 멀쩡한 손의 장검과 부푼 괴물 팔

기괴한 점: 몸 반쪽은 반듯한 기사인데 나머지 반쪽은 검붉은 갑주가 집어삼켰다

```text
grotesque dark fantasy knight, medieval full plate armor with closed helmet, pauldrons, breastplate, gauntlets and greaves, a knight split down the middle into two halves, the right half is a neat dignified knight in pale silver grey plate holding a straight longsword lowered, the left half has been devoured by a bulging dark crimson organic armor with spikes, teeth and a hugely swollen clawed arm reaching out to the left, the helmet is half clean visor and half snarling fanged mask, the clean hand tries to hold the monstrous arm back, torn half cape, the armor has fused with the body and grown wrong, warped asymmetric plates, disturbing broken proportions, still clearly a knight, the plates grew out of the body as one continuous natural surface like shell or horn, edges flow into each other with no fastenings, one single figure, full body, nothing cropped, the figure is small in the frame, large empty white space above the head, below the feet and on both sides, both feet and every tip fully visible, three-quarter side profile facing left, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background, no ground, no glow --no pixel art, cute, chibi, cartoon, handsome face, clean heroic knight, animal body, four legs, robot, text, cast shadow, second character, horse, glowing eyes, glowing cracks, lava, nudity, frame, leather straps, belts, buckles, rivets, laces, chainmail --ar 1:1 --raw --sref https://s.mj.run/_szD6LsqEug --v 9
```

## 공격 그림

### 1. 이빨 투구 기사 공격 → 받은 이름 앞에 `iron-attack-`

```text
the exact same grotesque knight as in the image with the same helmet, armor, weapon, colors, body proportions and drawing style, in a completely new action pose, side view facing left and attacking toward the left: lunging low with the front knee bent, both jagged forearm blades crossing in a wide scissor slash in front of the body, the vertical toothed mouth of the helmet torn wide open. The whole body, both feet and the whole weapon stay inside the frame with wide empty space on every side, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background --no same pose as the image, relaxed standing, facing right, cropped weapon, cropped feet, extra arms, second character, enemy, motion blur, slash effect, glow, sparks, blood, ground, cast shadow, text, pixel art, chibi --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/b4f98c0d-d34c-4ab2-8376-85057df1bd4e/0_0.png --v 8.2
```

### 2. 긴 목 기사 공격 → 받은 이름 앞에 `bone-attack-`

```text
the exact same grotesque knight as in the image with the same helmet, armor, weapon, colors, body proportions and drawing style, in a completely new action pose, side view facing left and attacking toward the left: a very long stretched thrust, the whole long body and long neck leaning far forward to the left, the bone lance driven straight out to the left at chest height, the grey cape blown back to the right. The whole body, both feet and the whole weapon stay inside the frame with wide empty space on every side, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background --no same pose as the image, relaxed standing, facing right, cropped weapon, cropped feet, extra arms, second character, enemy, motion blur, slash effect, glow, sparks, blood, ground, cast shadow, text, pixel art, chibi --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/a0b6f08e-7bb2-444a-b8d5-94db73b0f13a/0_2.png --v 8.2
```

### 3. 가슴 머리 기사 공격 → 받은 이름 앞에 `chest-head-attack-`

```text
the exact same grotesque knight as in the image with the same helmet, armor, weapon, colors, body proportions and drawing style, in a completely new action pose, side view facing left and attacking toward the left: charging shoulder first to the left, the gigantic shell-like arm swung forward as a battering ram, the other horn-shaped arm pulled back, heavy back leg pushing off the ground. The whole body, both feet and the whole weapon stay inside the frame with wide empty space on every side, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background --no same pose as the image, relaxed standing, facing right, cropped weapon, cropped feet, extra arms, second character, enemy, motion blur, slash effect, glow, sparks, blood, ground, cast shadow, text, pixel art, chibi --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/dc937c44-c46c-4a8c-a6a0-5a5784cbf55d/0_1.png --v 8.2
```

### 4. 배 입 기사 공격 → 받은 이름 앞에 `belly-maw-attack-`

```text
the exact same grotesque knight as in the image with the same helmet, armor, weapon, colors, body proportions and drawing style, in a completely new action pose, side view facing left and attacking toward the left: the whole round body thrown forward to the left, the huge belly mouth gaping twice as wide with every metal tooth showing as if biting, the heavy axe raised high behind the head in one hand. The whole body, both feet and the whole weapon stay inside the frame with wide empty space on every side, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background --no same pose as the image, relaxed standing, facing right, cropped weapon, cropped feet, extra arms, second character, enemy, motion blur, slash effect, glow, sparks, blood, ground, cast shadow, text, pixel art, chibi --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/8ad50a7d-7b8f-4dd3-8779-c74972cca3f4/0_2.png --v 8.2
```

### 5. 손 망토 기사 공격 → 받은 이름 앞에 `many-hands-attack-`

```text
the exact same grotesque knight as in the image with the same helmet, armor, weapon, colors, body proportions and drawing style, in a completely new action pose, side view facing left and attacking toward the left: a fast stabbing lunge to the left with the long thin greatsword, while all the long thin hands from under the cape shoot forward over the shoulders and grab toward the left with spread fingers. The whole body, both feet and the whole weapon stay inside the frame with wide empty space on every side, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background --no same pose as the image, relaxed standing, facing right, cropped weapon, cropped feet, extra arms, second character, enemy, motion blur, slash effect, glow, sparks, blood, ground, cast shadow, text, pixel art, chibi --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/c55fe04e-cad2-4248-a1c4-187461704a80/0_1.png --v 8.2
```

### 6. 꽃 투구 여기사 공격 → 받은 이름 앞에 `bloom-helm-attack-`

```text
the exact same grotesque knight as in the image with the same helmet, armor, weapon, colors, body proportions and drawing style, in a completely new action pose, side view facing left and attacking toward the left: a fencer leap to the left on one pointed foot, one long needle blade thrust straight out to the left, the other raised behind, the petals of the helmet spread fully open, the bladed skirt whirling. The whole body, both feet and the whole weapon stay inside the frame with wide empty space on every side, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background --no same pose as the image, relaxed standing, facing right, cropped weapon, cropped feet, extra arms, second character, enemy, motion blur, slash effect, glow, sparks, blood, ground, cast shadow, text, pixel art, chibi --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/af820a0b-08c9-4ca8-a86d-dda0facab58c/0_2.png --v 8.2
```

### 7. 얼굴 갑옷 기사 공격 → 받은 이름 앞에 `face-crown-attack-`

```text
the exact same grotesque knight as in the image with the same helmet, armor, weapon, colors, body proportions and drawing style, in a completely new action pose, side view facing left and attacking toward the left: rearing up and hammering down to the left with both gigantic arms together, the red cape flying up behind, the metal faces on the armor still with closed eyes. The whole body, both feet and the whole weapon stay inside the frame with wide empty space on every side, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background --no same pose as the image, relaxed standing, facing right, cropped weapon, cropped feet, extra arms, second character, enemy, motion blur, slash effect, glow, sparks, blood, ground, cast shadow, text, pixel art, chibi --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/68ce4c83-77f4-4ad7-8c06-1f56424874b4/0_0.png --v 8.2
```

### 8. 제 투구를 든 기사 공격 → 받은 이름 앞에 `own-helm-attack-`

```text
the exact same grotesque knight as in the image with the same helmet, armor, weapon, colors, body proportions and drawing style, in a completely new action pose, side view facing left and attacking toward the left: a wide two-step executioner swing, the long blunt sword sweeping horizontally to the left at waist height in the right hand, the left hand holding its own closed helmet high up and back like a lantern, the ragged skirt whirling. The whole body, both feet and the whole weapon stay inside the frame with wide empty space on every side, heavy black ink lineart, cross-hatching shadows, muted dark fantasy anime illustration, isolated on a pure solid white background --no same pose as the image, relaxed standing, facing right, cropped weapon, cropped feet, extra arms, second character, enemy, motion blur, slash effect, glow, sparks, blood, ground, cast shadow, text, pixel art, chibi --ar 3:2 --raw --sref https://s.mj.run/_szD6LsqEug --edit https://cdn.midjourney.com/4d28093e-61cc-4fde-8ccd-e86ff2bcd8ad/0_0.png --v 8.2
```
