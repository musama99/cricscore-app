import { router, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState, type RefObject } from "react";
import {
  BackHandler,
  findNodeHandle,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { useAppTheme } from "@/utils/theme-context";

const TEAM_NAME_MIN = 2;
const TEAM_NAME_MAX = 25;
const OVERS_MIN = 1;
const OVERS_MAX = 100;
const WICKETS_MIN = 1;
const WICKETS_MAX = 20;

const onlyNumbers = (value: string) => value.replace(/[^0-9]/g, "");

const normalizeName = (value: string) => value.trim().replace(/\s+/g, " ");

const isValidLength = (value: string, min: number, max: number) => {
  const text = value.trim();
  return text.length >= min && text.length <= max;
};

export default function CreateMatchScreen() {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompactLayout = width < 380;

  const [matchName, setMatchName] = useState("");
  const [teamA, setTeamA] = useState("");
  const [teamB, setTeamB] = useState("");
  const [overs, setOvers] = useState("");
  const [wickets, setWickets] = useState("");
  const [tossWinner, setTossWinner] = useState<"teamA" | "teamB" | "">("");
  const [chooseTo, setChooseTo] = useState<"bat" | "bowl" | "">("");

  const [noticeVisible, setNoticeVisible] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [noticeIcon, setNoticeIcon] = useState("⚠️");
  const [pendingExit, setPendingExit] = useState<"back" | "home" | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const matchNameInputRef = useRef<TextInput>(null);
  const teamAInputRef = useRef<TextInput>(null);
  const teamBInputRef = useRef<TextInput>(null);
  const oversInputRef = useRef<TextInput>(null);
  const wicketsInputRef = useRef<TextInput>(null);

  const scrollInputAboveKeyboard = (inputRef: RefObject<TextInput | null>) => {
    setTimeout(() => {
      const inputHandle = findNodeHandle(inputRef.current);

      if (!inputHandle) {
        return;
      }

      scrollViewRef.current?.scrollResponderScrollNativeHandleToKeyboard(
        inputHandle,
        110,
        true,
      );
    }, 120);
  };

  const hasFormProgress =
    normalizeName(matchName).length > 0 ||
    normalizeName(teamA).length > 0 ||
    normalizeName(teamB).length > 0 ||
    overs.trim().length > 0 ||
    wickets.trim().length > 0 ||
    tossWinner !== "" ||
    chooseTo !== "";

  const leaveScreen = useCallback((destination: "back" | "home") => {
    setPendingExit(null);

    if (destination === "home") {
      router.replace("/home");
    } else {
      router.back();
    }
  }, []);

  const requestExit = useCallback(
    (destination: "back" | "home") => {
      if (hasFormProgress) {
        setPendingExit(destination);
        return;
      }

      leaveScreen(destination);
    },
    [hasFormProgress, leaveScreen],
  );

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          requestExit("back");
          return true;
        },
      );

      return () => subscription.remove();
    }, [requestExit]),
  );

  const showNotice = (title: string, message: string, icon = "⚠️") => {
    setNoticeTitle(title);
    setNoticeMessage(message);
    setNoticeIcon(icon);
    setNoticeVisible(true);
  };

  const inputStyle = [
    styles.input,
    {
      backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
      borderColor: colors.border,
      color: colors.text,
    },
  ];

  const optionStyle = (active: boolean) => [
    styles.optionButton,
    isCompactLayout && styles.optionButtonCompact,
    {
      backgroundColor: active ? colors.primary : isDark ? "#0F172A" : "#FFFFFF",
      borderColor: active ? colors.primary : colors.border,
    },
  ];

  const optionTextStyle = (active: boolean) => [
    styles.optionText,
    {
      color: active ? "#FFFFFF" : colors.text,
    },
  ];

  const handleStartMatch = () => {
    const normalizedMatchName = normalizeName(matchName);
    const normalizedTeamA = normalizeName(teamA);
    const normalizedTeamB = normalizeName(teamB);
    const finalOvers = overs.trim() || "20";
    const finalWickets = wickets.trim() || "10";

    if (!isValidLength(normalizedMatchName, 2, 50)) {
      showNotice(
        "Invalid Match Name",
        "Match name must be between 2 and 50 characters.",
      );
      return;
    }

    if (!isValidLength(normalizedTeamA, TEAM_NAME_MIN, TEAM_NAME_MAX)) {
      showNotice(
        "Invalid Team A",
        "Team A name must be between 2 and 25 characters.",
      );
      return;
    }

    if (!isValidLength(normalizedTeamB, TEAM_NAME_MIN, TEAM_NAME_MAX)) {
      showNotice(
        "Invalid Team B",
        "Team B name must be between 2 and 25 characters.",
      );
      return;
    }

    if (normalizedTeamA.toLowerCase() === normalizedTeamB.toLowerCase()) {
      showNotice("Invalid Teams", "Team A and Team B names must be different.");
      return;
    }

    const oversNumber = Number(finalOvers);
    const wicketsNumber = Number(finalWickets);

    if (!oversNumber || oversNumber < OVERS_MIN || oversNumber > OVERS_MAX) {
      showNotice("Invalid Overs", "Overs must be between 1 and 100.");
      return;
    }

    if (
      !wicketsNumber ||
      wicketsNumber < WICKETS_MIN ||
      wicketsNumber > WICKETS_MAX
    ) {
      showNotice("Invalid Wickets", "Wickets must be between 1 and 20.");
      return;
    }

    if (!tossWinner) {
      showNotice("Required", "Please select toss winner.", "🪙");
      return;
    }

    if (!chooseTo) {
      showNotice("Required", "Please select Bat or Bowl.", "🏏");
      return;
    }

    const tossWinnerName =
      tossWinner === "teamA" ? normalizedTeamA : normalizedTeamB;

    let battingTeam = "";
    let bowlingTeam = "";

    if (chooseTo === "bat") {
      battingTeam = tossWinnerName;
      bowlingTeam = tossWinner === "teamA" ? normalizedTeamB : normalizedTeamA;
    } else {
      bowlingTeam = tossWinnerName;
      battingTeam = tossWinner === "teamA" ? normalizedTeamB : normalizedTeamA;
    }

    router.push({
      pathname: "/scoring",
      params: {
        matchName: normalizedMatchName,
        teamA: normalizedTeamA,
        teamB: normalizedTeamB,
        overs: finalOvers,
        wickets: finalWickets,
        tossWinner: tossWinnerName,
        chooseTo,
        battingTeam,
        bowlingTeam,
      },
    });
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={[styles.keyboardView, { backgroundColor: colors.background }]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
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
            accessibilityRole="button"
            style={[
              styles.headerBtn,
              { backgroundColor: colors.screen, borderColor: colors.border },
            ]}
            onPress={() => requestExit("back")}
            hitSlop={10}
          >
            <Text style={[styles.headerBtnText, { color: colors.text }]}>
              ‹
            </Text>
          </TouchableOpacity>

          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Create Match
          </Text>

          <TouchableOpacity
            accessibilityRole="button"
            style={[
              styles.headerBtn,
              { backgroundColor: colors.screen, borderColor: colors.border },
            ]}
            onPress={() => requestExit("home")}
            hitSlop={10}
          >
            <Text style={[styles.homeText, { color: colors.text }]}>⌂</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          ref={scrollViewRef}
          style={styles.scrollView}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          overScrollMode="never"
          contentContainerStyle={[
            styles.container,
            {
              width: "100%",
              maxWidth: 720,
              alignSelf: "center",
              paddingBottom: Math.max(insets.bottom + 24, 32),
            },
          ]}
        >
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: colors.primary,
              },
            ]}
          >
            <Text style={styles.heroEmoji}>🏏</Text>
            <View style={styles.heroTextBox}>
              <Text style={styles.heroTitle}>Quick Match Setup</Text>
              <Text style={styles.heroSubtitle}>
                Create your cricket match in seconds
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.screen,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardEmoji}>📋</Text>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                MATCH DETAILS
              </Text>
            </View>

            <View
              style={[styles.divider, { backgroundColor: colors.border }]}
            />

            <Text style={[styles.label, { color: colors.text }]}>
              Match Name <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputWrap}>
              <Text style={styles.inputEmoji}>🏆</Text>
              <TextInput
                ref={matchNameInputRef}
                style={inputStyle}
                placeholder="Sunday League Final"
                placeholderTextColor={colors.muted}
                value={matchName}
                onChangeText={setMatchName}
                maxLength={50}
                returnKeyType="next"
                blurOnSubmit={false}
                onFocus={() => scrollInputAboveKeyboard(matchNameInputRef)}
                onSubmitEditing={() => teamAInputRef.current?.focus()}
              />
            </View>

            <Text style={[styles.label, { color: colors.text }]}>
              Team A Name <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputWrap}>
              <Text style={styles.inputEmoji}>👥</Text>
              <TextInput
                ref={teamAInputRef}
                style={inputStyle}
                placeholder="Titans XI"
                placeholderTextColor={colors.muted}
                value={teamA}
                onChangeText={setTeamA}
                maxLength={25}
                returnKeyType="next"
                blurOnSubmit={false}
                onFocus={() => scrollInputAboveKeyboard(teamAInputRef)}
                onSubmitEditing={() => teamBInputRef.current?.focus()}
              />
            </View>

            <Text style={[styles.label, { color: colors.text }]}>
              Team B Name <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputWrap}>
              <Text style={styles.inputEmoji}>👥</Text>
              <TextInput
                ref={teamBInputRef}
                style={inputStyle}
                placeholder="Warriors XI"
                placeholderTextColor={colors.muted}
                value={teamB}
                onChangeText={setTeamB}
                maxLength={25}
                returnKeyType="next"
                blurOnSubmit={false}
                onFocus={() => scrollInputAboveKeyboard(teamBInputRef)}
                onSubmitEditing={() => oversInputRef.current?.focus()}
              />
            </View>

            <View style={[styles.row, isCompactLayout && styles.rowCompact]}>
              <View
                style={[styles.half, isCompactLayout && styles.halfCompact]}
              >
                <Text style={[styles.label, { color: colors.text }]}>
                  Total Overs
                </Text>
                <View style={styles.inputWrap}>
                  <Text style={styles.inputEmoji}>⏱️</Text>
                  <TextInput
                    ref={oversInputRef}
                    style={inputStyle}
                    placeholder="20"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    maxLength={3}
                    value={overs}
                    onChangeText={(text) => setOvers(onlyNumbers(text))}
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onFocus={() => scrollInputAboveKeyboard(oversInputRef)}
                    onSubmitEditing={() => wicketsInputRef.current?.focus()}
                  />
                </View>
              </View>

              <View
                style={[styles.half, isCompactLayout && styles.halfCompact]}
              >
                <Text style={[styles.label, { color: colors.text }]}>
                  Total Wickets
                </Text>
                <View style={styles.inputWrap}>
                  <Text style={styles.inputEmoji}>🎯</Text>
                  <TextInput
                    ref={wicketsInputRef}
                    style={inputStyle}
                    placeholder="10"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    maxLength={2}
                    value={wickets}
                    onChangeText={(text) => setWickets(onlyNumbers(text))}
                    returnKeyType="done"
                    onFocus={() => scrollInputAboveKeyboard(wicketsInputRef)}
                  />
                </View>
              </View>
            </View>
          </View>

          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.screen,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardEmoji}>🪙</Text>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                TOSS DECISION
              </Text>
            </View>

            <View
              style={[styles.divider, { backgroundColor: colors.border }]}
            />

            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Toss Won By <Text style={styles.requiredStar}>*</Text>
            </Text>

            <View
              style={[
                styles.optionRow,
                isCompactLayout && styles.optionRowCompact,
              ]}
            >
              <TouchableOpacity
                accessibilityRole="button"
                style={optionStyle(tossWinner === "teamA")}
                onPress={() => setTossWinner("teamA")}
                accessibilityLabel={`${teamA.trim() || "Team A"} won the toss`}
                accessibilityState={{ selected: tossWinner === "teamA" }}
              >
                <Text style={styles.optionEmoji}>🏆</Text>
                <Text
                  style={optionTextStyle(tossWinner === "teamA")}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.68}
                  allowFontScaling={false}
                >
                  {teamA.trim() || "Team A"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                style={optionStyle(tossWinner === "teamB")}
                onPress={() => setTossWinner("teamB")}
                accessibilityLabel={`${teamB.trim() || "Team B"} won the toss`}
                accessibilityState={{ selected: tossWinner === "teamB" }}
              >
                <Text style={styles.optionEmoji}>🏆</Text>
                <Text
                  style={optionTextStyle(tossWinner === "teamB")}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.68}
                  allowFontScaling={false}
                >
                  {teamB.trim() || "Team B"}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Choose To <Text style={styles.requiredStar}>*</Text>
            </Text>

            <View
              style={[
                styles.optionRow,
                isCompactLayout && styles.optionRowCompact,
              ]}
            >
              <TouchableOpacity
                accessibilityRole="button"
                style={optionStyle(chooseTo === "bat")}
                onPress={() => setChooseTo("bat")}
                accessibilityLabel="Choose to bat"
                accessibilityState={{ selected: chooseTo === "bat" }}
              >
                <Text style={styles.optionEmoji}>🏏</Text>
                <Text
                  style={optionTextStyle(chooseTo === "bat")}
                  numberOfLines={1}
                  allowFontScaling={false}
                >
                  Bat
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                style={optionStyle(chooseTo === "bowl")}
                onPress={() => setChooseTo("bowl")}
                accessibilityLabel="Choose to bowl"
                accessibilityState={{ selected: chooseTo === "bowl" }}
              >
                <Text style={styles.optionEmoji}>🥎</Text>
                <Text
                  style={optionTextStyle(chooseTo === "bowl")}
                  numberOfLines={1}
                  allowFontScaling={false}
                >
                  Bowl
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.startButton, { backgroundColor: colors.primary }]}
            onPress={handleStartMatch}
          >
            <Text style={styles.startButtonIcon}>🏏</Text>
            <Text style={styles.startButtonText}>START MATCH</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={noticeVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNoticeVisible(false)}
      >
        <View
          style={[
            styles.modalOverlay,
            {
              paddingTop: insets.top + 20,
              paddingBottom: insets.bottom + 20,
            },
          ]}
        >
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.screen,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.modalIcon}>{noticeIcon}</Text>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {noticeTitle}
            </Text>
            <Text style={[styles.modalMessage, { color: colors.muted }]}>
              {noticeMessage}
            </Text>

            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.modalButton, { backgroundColor: colors.primary }]}
              onPress={() => setNoticeVisible(false)}
            >
              <Text style={styles.modalButtonText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={pendingExit !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingExit(null)}
      >
        <View
          style={[
            styles.modalOverlay,
            {
              paddingTop: insets.top + 20,
              paddingBottom: insets.bottom + 20,
            },
          ]}
        >
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.screen,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={styles.modalIcon}>📝</Text>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Leave Match Setup?
            </Text>
            <Text style={[styles.modalMessage, { color: colors.muted }]}>
              Your current match details have not been started and will be
              discarded.
            </Text>

            <View style={styles.exitActions}>
              <TouchableOpacity
                accessibilityRole="button"
                style={[
                  styles.exitCancelButton,
                  { borderColor: colors.border, backgroundColor: colors.card },
                ]}
                onPress={() => setPendingExit(null)}
                accessibilityLabel="Continue editing match setup"
              >
                <Text
                  style={[styles.exitCancelText, { color: colors.text }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                  allowFontScaling={false}
                >
                  Continue Editing
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                style={styles.exitLeaveButton}
                onPress={() => pendingExit && leaveScreen(pendingExit)}
                accessibilityLabel="Discard match setup and leave"
              >
                <Text
                  style={styles.exitLeaveText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                  allowFontScaling={false}
                >
                  Discard & Leave
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },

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
  headerTitle: {
    fontSize: 21,
    fontWeight: "900",
  },

  container: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
  },

  card: {
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },

  divider: {
    height: 1,
    marginTop: 8,
    marginBottom: 2,
    opacity: 0.65,
  },

  label: {
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 4,
    marginTop: 7,
  },

  input: {
    borderWidth: 1,
    borderRadius: 13,
    paddingLeft: 40,
    paddingRight: 12,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: "800",
  },

  inputEmoji: {
    position: "absolute",
    left: 12,
    zIndex: 2,
    fontSize: 16,
  },

  sectionTitle: {
    marginTop: 8,
    marginBottom: 6,
    fontSize: 13,
    fontWeight: "900",
  },

  optionButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 13,
    paddingVertical: 9,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  optionButtonCompact: {
    flex: 0,
    flexBasis: "auto",
    width: "100%",
  },

  startButton: {
    minHeight: 50,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
    marginBottom: 4,
    flexDirection: "row",
    shadowColor: "#000",
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  heroCard: {
    borderRadius: 22,
    padding: 12,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  heroEmoji: {
    fontSize: 32,
    marginRight: 12,
  },
  heroTextBox: {
    flex: 1,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  heroSubtitle: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 13,
    fontWeight: "700",
    marginTop: 3,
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

  inputWrap: {
    position: "relative",
    justifyContent: "center",
  },

  row: {
    flexDirection: "row",
    gap: 12,
  },
  rowCompact: {
    flexDirection: "column",
  },
  half: {
    flex: 1,
  },
  halfCompact: {
    flex: 0,
    width: "100%",
  },

  optionRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
  },
  optionRowCompact: {
    flexDirection: "column",
  },

  optionEmoji: {
    fontSize: 17,
    marginRight: 7,
  },
  optionText: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },

  startButtonIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  startButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 0.5,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.75)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "90%",
    alignSelf: "center",
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    alignItems: "center",
  },
  modalIcon: {
    fontSize: 42,
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "900",
    textAlign: "center",
  },
  modalMessage: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  modalButton: {
    width: "100%",
    borderRadius: 15,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 20,
  },
  modalButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },
  exitActions: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
    marginTop: 20,
  },
  exitCancelButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 48,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  exitCancelText: {
    width: "100%",
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },
  exitLeaveButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 48,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#DC2626",
  },
  exitLeaveText: {
    width: "100%",
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
    includeFontPadding: false,
  },
  requiredStar: {
    color: "#DC2626",
    fontWeight: "900",
  },
});
