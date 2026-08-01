import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  Animated,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { useAppTheme } from "@/utils/theme-context";

export default function TossScreen() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();

  const [result, setResult] = useState<"Heads" | "Tails" | "">("");
  const [isFlipping, setIsFlipping] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);
  const flipAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const tossCoin = () => {
    if (isFlipping) return;

    setResult("");
    setShowResultModal(false);
    setIsFlipping(true);
    flipAnim.setValue(0);
    scaleAnim.setValue(1);

    Animated.parallel([
      Animated.timing(flipAnim, {
        toValue: 1,
        duration: 3500,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.08,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 3200,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      const tossResult = Math.random() < 0.5 ? "Heads" : "Tails";
      setResult(tossResult);
      setIsFlipping(false);
      setShowResultModal(true);
    });
  };

  const rotateY = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "2160deg"],
  });

  const coinBg = isDark ? "#FACC15" : "#FEF3C7";
  const coinBorder = isDark ? "#FDE68A" : "#D97706";

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.headerBtn,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
          onPress={() => router.back()}
          accessibilityLabel="Go back"
          hitSlop={10}
        
  accessibilityRole="button"
>
          <Text style={[styles.headerBtnText, { color: colors.text }]}>‹</Text>
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Toss</Text>
          <Text style={[styles.headerSubtitle, { color: colors.muted }]}>
            MATCH DECISION
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.headerBtn,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
          onPress={() => router.replace("/home")}
          accessibilityLabel="Go home"
          hitSlop={10}
        
  accessibilityRole="button"
>
          <Text style={[styles.homeText, { color: colors.text }]}>⌂</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scrollContent,
          {
            width: "100%",
            maxWidth: 720,
            alignSelf: "center",
            backgroundColor: colors.background,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Banner */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: colors.primary,
              borderColor: colors.primaryLight,
            },
          ]}
        >
          <View style={styles.heroTextWrap}>
            <Text style={styles.heroEyebrow}>🪙 MATCH TOSS</Text>
            <Text style={styles.heroTitle}>Decide Who Starts</Text>
            <Text style={styles.heroSubtitle}>
              Flip the coin and choose bat or bowl with confidence.
            </Text>
          </View>
        </View>

        {/* Coin Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.screen, borderColor: colors.border },
          ]}
        >
          <View style={styles.cardHeader}>
            <Text style={styles.cardEmoji}>🎯</Text>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              COIN FLIP
            </Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Coin */}
          <View style={styles.coinArea}>
            <View
              style={[
                styles.coinGlowOuter,
                {
                  backgroundColor: isDark
                    ? "rgba(34,197,94,0.10)"
                    : "rgba(34,197,94,0.12)",
                },
              ]}
            />
            <View
              style={[
                styles.coinGlowInner,
                {
                  backgroundColor: isDark
                    ? "rgba(250,204,21,0.10)"
                    : "rgba(250,204,21,0.16)",
                },
              ]}
            />

            <Animated.View
              style={[
                styles.coin,
                {
                  backgroundColor: coinBg,
                  borderColor: coinBorder,
                  transform: [{ rotateY }, { scale: scaleAnim }],
                },
              ]}
            >
              <Text style={styles.coinIcon}>🪙</Text>
              <Text style={styles.coinLabel}>
                {isFlipping ? "FLIP" : result ? result.toUpperCase() : "TOSS"}
              </Text>
            </Animated.View>
          </View>

          {/* Flip Button */}
          <TouchableOpacity
            style={[
              styles.tossButton,
              { backgroundColor: colors.primary },
              isFlipping && styles.disabledButton,
            ]}
            disabled={isFlipping}
            onPress={tossCoin}
            activeOpacity={0.82}
          
  accessibilityRole="button"
>
            <Text style={styles.tossButtonIcon}>
              {isFlipping ? "🔄" : "🪙"}
            </Text>
            <Text style={styles.tossButtonText}>
              {isFlipping ? "Flipping..." : "Flip Coin"}
            </Text>
          </TouchableOpacity>

          {/* Inline Result */}
          {!!result && !isFlipping && (
            <View
              style={[
                styles.resultRow,
                {
                  backgroundColor: isDark ? "rgba(34,197,94,0.10)" : "#DCFCE7",
                  borderColor: colors.primaryLight,
                },
              ]}
            >
              <Text style={[styles.resultLabel, { color: colors.muted }]}>
                RESULT
              </Text>
              <View style={styles.resultBadge}>
                <Text
                  style={[styles.resultValue, { color: colors.primaryLight }]}
                >
                  {result.toUpperCase()}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* Tip Card */}
        <View
          style={[
            styles.tipCard,
            {
              backgroundColor: colors.screen,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={styles.tipIcon}>💡</Text>
          <View style={styles.tipTextWrap}>
            <Text style={[styles.tipTitle, { color: colors.text }]}>
              Quick Tip
            </Text>
            <Text style={[styles.tipText, { color: colors.muted }]}>
              Winner of the toss can choose to bat or bowl first.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Result Modal */}
      <Modal
        visible={showResultModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowResultModal(false)}
      >
        <View style={styles.modalOverlay}>
          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={[
              styles.modalScrollContent,
              {
                paddingTop: Math.max(insets.top, 16),
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            <View
              style={[
                styles.modalCard,
                { backgroundColor: colors.screen, borderColor: colors.border },
              ]}
            >
              <View
                style={[
                  styles.modalCoinCircle,
                  {
                    backgroundColor: isDark
                      ? "rgba(250,204,21,0.14)"
                      : "#FEF3C7",
                    borderColor: isDark ? "#FACC15" : "#D97706",
                  },
                ]}
              >
                <Text style={styles.modalCoinIcon}>🪙</Text>
              </View>

              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Toss Result
              </Text>

              <View
                style={[
                  styles.modalResultBadge,
                  {
                    backgroundColor: isDark
                      ? "rgba(34,197,94,0.12)"
                      : "#DCFCE7",
                    borderColor: colors.primaryLight,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modalResultText,
                    { color: colors.primaryLight },
                  ]}
                >
                  {result.toUpperCase()}
                </Text>
              </View>

              <Text style={[styles.modalSubtitle, { color: colors.muted }]}>
                The coin landed on {result}.
              </Text>

              <View
                style={[
                  styles.modalDivider,
                  { backgroundColor: colors.border },
                ]}
              />

              <TouchableOpacity
                style={[
                  styles.modalButton,
                  { backgroundColor: colors.primary },
                ]}
                onPress={() => setShowResultModal(false)}
                activeOpacity={0.84}
              
  accessibilityRole="button"
>
                <Text style={styles.modalButtonText}>Continue</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerBtn: {
    width: 42,
    height: 42,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
  },
  headerBtnText: {
    fontSize: 34,
    fontWeight: "900",
    marginTop: -5,
  },
  homeText: {
    fontSize: 22,
    fontWeight: "900",
  },
  headerTitleWrap: {
    alignItems: "center",
    flex: 1,
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: "900",
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: "800",
    marginTop: 1,
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },

  // Scroll
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
  },

  // Hero
  heroCard: {
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  heroTextWrap: {
    alignItems: "center",
  },
  heroEyebrow: {
    color: "rgba(255,255,255,0.86)",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 23,
    fontWeight: "900",
    marginTop: 5,
  },
  heroSubtitle: {
    color: "rgba(255,255,255,0.86)",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 5,
    lineHeight: 17,
  },

  // Card
  card: {
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  cardEmoji: {
    fontSize: 22,
    marginRight: 9,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  divider: {
    height: 1,
    marginTop: 10,
    marginBottom: 4,
    opacity: 0.65,
  },

  // Coin
  coinArea: {
    height: 220,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 8,
  },
  coinGlowOuter: {
    position: "absolute",
    width: 196,
    height: 196,
    borderRadius: 98,
  },
  coinGlowInner: {
    position: "absolute",
    width: 148,
    height: 148,
    borderRadius: 74,
  },
  coin: {
    width: 148,
    height: 148,
    borderRadius: 74,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  coinIcon: {
    fontSize: 46,
  },
  coinLabel: {
    color: "#111827",
    fontSize: 15,
    fontWeight: "900",
    marginTop: 6,
    letterSpacing: 0.8,
  },

  // Toss Button
  tossButton: {
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    marginTop: 4,
    shadowColor: "#000",
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  disabledButton: {
    opacity: 0.72,
  },
  tossButtonIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  tossButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 0.3,
  },

  // Inline Result
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  resultLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },
  resultBadge: {
    alignItems: "center",
  },
  resultValue: {
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 1,
  },
  // Tip
  tipCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
    flexDirection: "row",
    alignItems: "center",
  },
  tipIcon: {
    fontSize: 24,
    marginRight: 10,
  },
  tipTextWrap: {
    flex: 1,
  },
  tipTitle: {
    fontSize: 13,
    fontWeight: "900",
  },
  tipText: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2,
    lineHeight: 17,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.75)",
  },
  modalScroll: {
    flex: 1,
    width: "100%",
  },
  modalScrollContent: {
    flexGrow: 1,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    maxHeight: "90%",
    alignSelf: "center",
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  modalCoinCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  modalCoinIcon: {
    fontSize: 44,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 12,
  },
  modalResultBadge: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 28,
    paddingVertical: 10,
    marginBottom: 12,
  },
  modalResultText: {
    fontSize: 36,
    fontWeight: "900",
    letterSpacing: 2,
  },
  modalSubtitle: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 20,
  },
  modalDivider: {
    width: "100%",
    height: 1,
    marginVertical: 18,
    opacity: 0.6,
  },
  modalButton: {
    width: "100%",
    borderRadius: 15,
    paddingVertical: 14,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  modalButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
  },
});
