import React from "react";
import { StyleSheet } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import DashboardPetOwner from "../screens/PetOwner/Dashboard";
import Pets from "../screens/PetOwner/Pets";
import ScanQr from "../screens/PetOwner/ScanQr";
import ClinicScreen from "../screens/PetOwner/ClinicScreen";
import Profile from "../screens/PetOwner/Profile";

// สร้างตัวจัดการแถบเมนูนำทางด้านล่าง (Bottom Tab Navigator)
const Tab = createBottomTabNavigator();

// Component หลักสำหรับจัดการแถบเมนูหลักของฝั่งเจ้าของสัตว์เลี้ยง
export default function PetOwnerTabs({ setIsLoggedIn }) {
  const insets = useSafeAreaInsets(); // ดึงระยะขอบปลอดภัยด้านล่างของหน้าจอ (เช่น แถบ Home Indicator)

  // ส่วนของ UI แถบเมนูนำทาง
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false, // ซ่อนแถบ Header
        tabBarActiveTintColor: "#2C4A6F", // สีไอคอนและข้อความเมื่อแท็บถูกเลือก
        tabBarInactiveTintColor: "#94A3B8", // สีไอคอนและข้อความเมื่อแท็บไม่ได้ถูกเลือก
        tabBarStyle: [
          styles.tabBar,
          {
            height: 56 + insets.bottom, // ปรับความสูงแถบเมนูให้รองรับระยะขอบด้านล่างของแต่ละอุปกรณ์
            paddingBottom: insets.bottom > 0 ? insets.bottom : 6,
          },
        ],
        tabBarLabelStyle: styles.tabBarLabel,
        tabBarItemStyle: styles.tabBarItem,
      }}
    >
      {/* หน้าแรก (Dashboard) */}
      <Tab.Screen
        name="Dashboard"
        component={DashboardPetOwner}
        options={{
          tabBarLabel: "หน้าแรก",
          tabBarIcon: ({ color }) => (
            <Feather name="home" size={22} color={color} />
          ),
        }}
      />

      {/* รายการสัตว์เลี้ยงของฉัน */}
      <Tab.Screen
        name="MyPets"
        component={Pets}
        options={{
          tabBarLabel: "สัตว์เลี้ยง",
          tabBarIcon: ({ color }) => (
            <MaterialCommunityIcons name="paw" size={23} color={color} />
          ),
        }}
      />

      {/* สแกน QR Code */}
      <Tab.Screen
        name="Scan QR"
        component={ScanQr}
        options={{
          tabBarLabel: "สแกน QR",
          tabBarIcon: ({ color }) => (
            <Feather name="camera" size={22} color={color} />
          ),
        }}
      />

      {/* ข้อมูลและนัดหมายคลินิก */}
      <Tab.Screen
        name="Clinic"
        component={ClinicScreen}
        options={{
          tabBarLabel: "คลินิก",
          tabBarIcon: ({ color }) => (
            <Feather name="plus-square" size={22} color={color} />
          ),
        }}
      />

      {/* โปรไฟล์และการตั้งค่าบัญชี (ส่งฟังก์ชัน setIsLoggedIn เพื่อรองรับการออกจากระบบ) */}
      <Tab.Screen
        name="Profile"
        options={{
          tabBarLabel: "โปรไฟล์",
          tabBarIcon: ({ color }) => (
            <Feather name="user" size={22} color={color} />
          ),
        }}
      >
        {(props) => (
          <Profile {...props} setIsLoggedIn={setIsLoggedIn} />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: "#FFFFFF", // พื้นหลังแถบเมนูสีขาว
    borderTopWidth: 1, // เส้นขอบบางด้านบน
    borderTopColor: "#E2EBF2", // สีเส้นขอบด้านบน
    paddingTop: 6, // ระยะห่างด้านบนภายในแถบเมนู
    elevation: 0, // ปิดเงาบน Android
    shadowOpacity: 0, // ปิดเงาบน iOS
  },
  tabBarLabel: {
    fontSize: 11, // ขนาดตัวอักษรชื่อแท็บ
    fontWeight: "600",
    marginTop: 2, // ระยะห่างระหว่างไอคอนกับข้อความ
  },
  tabBarItem: {
    paddingVertical: 2, // ระยะห่างบนล่างของแต่ละปุ่มแท็บ
  },
});