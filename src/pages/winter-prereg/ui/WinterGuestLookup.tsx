import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import { StatusBanner } from "@/shared/ui";
import { messageForError } from "@/shared/api";
import {
  lookupGuestWinterPrereg,
  type WinterPreregApplication,
} from "@/entities/winter-prereg";
import { normalizeEmail, useEmailVerification } from "@/features/onboarding";

import {
  QA_SAMPLE_GUEST_EMAIL,
  QA_SAMPLE_EXPIRED_CODE,
  QA_SAMPLE_WRONG_CODE,
  qaSampleApplication,
  type WinterQaSample,
} from "../model/qa-sample";
import { useQaVerification } from "./qa-verification";
import { Card, CardButton, CardTitle, NoticeCard } from "./winter-card";
import {
  WinterField,
  WinterFieldButton,
  WinterLink,
  useWinterText,
} from "./winter-kit";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * 비회원 사전 신청 내역 찾기(피그마 PRE-15 3584:12446). /winter?view=find
 *
 * - 신청한 이메일로 인증번호(purpose winter-prereg)를 받고 6자리를 확인한다.
 * - 확인해서 받은 토큰으로 POST /v1/winter-prereg/guest/lookup을 부른다. 이메일만으로는 아무것도 알 수 없다.
 * - 토큰은 조회 한 번에 쓰고 없어진다. 신청이 있으면 onFound로 신청 내역(PRE-04B)과 guestKey를 넘긴다.
 * - 신청이 없으면 이 카드 자리에 "신청 내역이 없어요" 안내를 보인다.
 * - QA 예시 모드(model/qa-sample.ts)에서는 이메일을 채워 두고 인증과 조회를 서버 없이 넘긴다.
 *   인증을 마치면 예시 신청 내역을, ?qaSample=none이면 신청이 없다는 안내를 보인다.
 */
export function WinterGuestLookup({
  sample = null,
  preregOpen,
  saleOpen,
  onFound,
  onApply,
  onBuy,
}: {
  sample?: WinterQaSample | null;
  preregOpen: boolean;
  saleOpen: boolean;
  /** guestKey는 이 신청의 메일 끄기·취소에 30분 동안 쓰는 열쇠다. 서버가 못 만들면 null. */
  onFound: (application: WinterPreregApplication, guestKey: string | null, guestKeyExpiresAt: string | null) => void;
  onApply: () => void;
  onBuy: () => void;
}) {
  const t = useWinterText();
  const [email, setEmail] = useState(
    sample && !sample.empty ? QA_SAMPLE_GUEST_EMAIL : ""
  );
  const liveVerification = useEmailVerification(email, {
    purpose: "winter-prereg",
    enabled: true,
  });
  const verification = useQaVerification(
    liveVerification,
    email,
    Boolean(sample)
  );
  const [looking, setLooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState<string | null>(null);
  // 같은 토큰으로 두 번 부르지 않는다(서버가 첫 조회에서 토큰을 쓴다).
  const usedToken = useRef<string | null>(null);

  const emailValid = EMAIL_PATTERN.test(email.trim());
  const { token } = verification;

  useEffect(() => {
    // 예시 모드는 서버를 부르지 않는다. 결과는 show가 바로 넘긴다.
    if (sample || !token || usedToken.current === token) return;
    usedToken.current = token;
    const address = normalizeEmail(email);
    setLooking(true);
    setError(null);
    lookupGuestWinterPrereg({ email: address, verificationToken: token })
      .then((result) => {
        if (result.applied && result.application)
          onFound(result.application, result.guestKey ?? null, result.guestKeyExpiresAt ?? null);
        else setNotFound(address);
      })
      .catch((failure) =>
        setError(
          messageForError(
            failure,
            "신청 내역을 찾지 못했어요. 인증번호를 다시 받아 주세요."
          )
        )
      )
      .finally(() => setLooking(false));
    // 토큰이 새로 생겼을 때만 부른다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const send = () => {
    setError(null);
    void verification.send();
  };
  const show = () => {
    if (verification.code.length !== 6) return;
    void verification.confirm();
    if (!sample || verification.code === QA_SAMPLE_WRONG_CODE || verification.code === QA_SAMPLE_EXPIRED_CODE) return;
    const address = normalizeEmail(email);
    if (sample.none) setNotFound(address);
    else
      onFound(
        qaSampleApplication({
          email: address,
          product: "BASIC",
          mail: true,
          member: false,
        }),
        null,
        null
      );
  };
  const restart = () => {
    setNotFound(null);
    setError(null);
    setEmail("");
  };

  if (notFound) {
    return (
      <NoticeCard
        chip={{ label: "신청 내역 찾기", tone: "sky" }}
        title="이 이메일로 받은 사전 신청이 없어요"
        body={`${notFound}로 신청한 내역을 찾지 못했어요.\n다른 이메일로 신청하셨다면 그 이메일로 다시 찾아 주세요.`}
      >
        {preregOpen ? (
          <CardButton label="사전 신청하기" onPress={onApply} />
        ) : null}
        {!preregOpen && saleOpen ? (
          <CardButton label="일반가로 구매하기" onPress={onBuy} />
        ) : null}
        <CardButton
          label="다른 이메일로 찾기"
          variant="outline"
          onPress={restart}
        />
      </NoticeCard>
    );
  }

  const codeSent = verification.codeSent;
  return (
    <Card>
      <CardTitle
        chip={{ label: "신청 내역 찾기", tone: "sky" }}
        title="사전 신청한 이메일을 확인할게요"
        subtitle={
          "신청할 때 쓴 이메일로 인증번호를 보내 드려요.\n번호를 입력하면 신청 내역을 볼 수 있어요."
        }
      />
      <WinterField
        label="보호자 이메일"
        pill
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
        placeholder="신청한 이메일"
        readOnly={codeSent}
        errorText={
          email.trim() && !emailValid
            ? "이메일 형식을 확인해 주세요."
            : undefined
        }
        trailing={
          codeSent ? undefined : (
            <WinterFieldButton
              label="인증번호 받기"
              accessibilityLabel="이메일 인증번호 받기"
              onPress={send}
              disabled={!emailValid}
              loading={verification.sending}
            />
          )
        }
      />
      <View style={styles.gap8}>
        <WinterField
          label="인증번호 6자리"
          pill
          value={verification.code}
          onChangeText={verification.setCode}
          keyboardType="number-pad"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="메일로 받은 숫자 6자리"
          maxLength={6}
          readOnly={!codeSent}
          hint={
            codeSent
              ? "10분 안에 입력해 주세요. 메일이 안 보이면 스팸함도 확인해 주세요."
              : undefined
          }
          onSubmitEditing={show}
        />
        {codeSent ? (
          <WinterLink
            label="이메일 주소 바꾸기"
            tone="muted"
            onPress={restart}
            text={t.linkMuted}
          />
        ) : null}
      </View>
      {verification.error ? (
        <StatusBanner variant="warning" label={verification.error} />
      ) : null}
      {error ? <StatusBanner variant="warning" label={error} /> : null}
      <View style={styles.gap12}>
        <CardButton
          label="신청 내역 보기"
          onPress={show}
          disabled={!codeSent || verification.code.length !== 6}
          loading={verification.confirming || looking}
        />
        <CardButton
          label={
            verification.resendIn > 0
              ? `인증번호 다시 받기 (${verification.resendIn}초)`
              : "인증번호 다시 받기"
          }
          variant="outline"
          onPress={send}
          disabled={!codeSent || verification.resendIn > 0}
          loading={codeSent && verification.sending}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  gap8: { gap: 8 },
  gap12: { gap: 12 },
});
