const supabase = require("../config/supabase");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const sendOTP = require("../utils/sendOTP");

/* ตรวจสอบการมีอยู่ของอีเมลและสถานะการตั้งรหัสผ่าน */
exports.checkEmail = async (req, res) => {
    try {
        const { email } = req.body; // รับอีเมลที่ผู้ใช้กรอก
        const { data: user, error } = await supabase.from("users").select("*").eq("email", email).single();

        if (error || !user) return res.status(404).json({ message: "ไม่พบอีเมลในระบบ กรุณาติดต่อสถานพยาบาลเพื่อลงทะเบียน" });
        if (user.status === 'inactive') return res.status(403).json({ message: "บัญชีถูกระงับ" });

        // ส่งสถานะกลับไปบอกว่าบัญชีนี้เคยตั้งรหัสผ่านไว้แล้วหรือไม่
        return res.status(200).json({ exists: true, hasPassword: !!user.password_hash });
    } catch (error) {
        return res.status(500).json({ message: "เกิดข้อผิดพลาด" });
    }
};

/* ส่งรหัส OTP ไปยังอีเมลเพื่อยืนยันตัวตน */
exports.requestOTP = async (req, res) => {
    try {
        const { email } = req.body;
        const { data: user } = await supabase.from("users").select("*").eq("email", email).single();
        if (!user) return res.status(404).json({ message: "ไม่พบอีเมลในระบบ" });

        // สุ่มตัวเลข OTP 6 หลัก และกำหนดเวลาหมดอายุ 5 นาที
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

        // บันทึก OTP ลงฐานข้อมูลและส่งอีเมลไปยังผู้ใช้
        await supabase.from("otp").insert({ user_id: user.user_id, otp_code: otp, type: "register", status: "pending", expires_at: expiresAt });
        await sendOTP(email, otp);

        return res.status(200).json({ message: "ส่งรหัส OTP แล้ว" });
    } catch (error) {
        return res.status(500).json({ message: "เกิดข้อผิดพลาด" });
    }
};

/* ยืนยันความถูกต้องและความสมบูรณ์ของรหัส OTP */
exports.verifyOTP = async (req, res) => {
    try {
        const { email, otp } = req.body; // รับอีเมลและรหัส OTP 6 หลักที่ผู้ใช้กรอก
        const { data: user } = await supabase.from("users").select("*").eq("email", email).single();
        if (!user) return res.status(404).json({ message: "ไม่พบผู้ใช้งาน" });

        // ค้นหารหัส OTP ล่าสุดที่ยังไม่ได้ใช้งานของบัญชีนี้
        const { data: otpData } = await supabase.from("otp")
            .select("*").eq("user_id", user.user_id).eq("otp_code", otp).eq("status", "pending")
            .order("created_at", { ascending: false }).limit(1).maybeSingle();

        if (!otpData) return res.status(400).json({ message: "รหัส OTP ไม่ถูกต้อง" });
        if (new Date(otpData.expires_at) < new Date()) return res.status(400).json({ message: "รหัส OTP หมดอายุแล้ว" });

        // เปลี่ยนสถานะรหัส OTP เป็นใช้งานแล้ว (used) เพื่อป้องกันการใช้ซ้ำ
        await supabase.from("otp").update({ status: "used" }).eq("otp_id", otpData.otp_id);

        return res.status(200).json({ message: "ยืนยัน OTP สำเร็จ" });
    } catch (error) {
        return res.status(500).json({ message: "เกิดข้อผิดพลาด" });
    }
};

/* สร้างรหัสผ่านใหม่สำหรับผู้ใช้ใหม่หลังผ่าน OTP และเข้าสู่ระบบทันที */
exports.createPassword = async (req, res) => {
    try {
        const { email, password } = req.body;
        const { data: user } = await supabase.from("users").select("*").eq("email", email).single();

        if (!user) return res.status(404).json({ message: "ไม่พบผู้ใช้งาน" });
        if (user.password_hash) return res.status(400).json({ message: "บัญชีนี้มีการตั้งรหัสผ่านไปแล้ว" });

        // เข้ารหัสรหัสผ่านด้วย bcrypt ก่อนบันทึกลงฐานข้อมูล
        const salt = await bcrypt.genSalt(10);
        const hashed = await bcrypt.hash(password, salt);

        await supabase.from("users").update({ password_hash: hashed, verified: true }).eq("user_id", user.user_id);

        // สร้าง JWT Token อายุ 7 วัน และดึงโปรไฟล์เจ้าของสัตว์เลี้ยงส่งกลับเพื่อเข้าสู่ระบบทันที
        const token = jwt.sign({ user_id: user.user_id, email: user.email, role: user.role }, process.env.JWT_SECRET || "secret", { expiresIn: "7d" });
        let profileData = null;
        if (user.role === "pet_owner") {
            const { data } = await supabase.from("pet_owners").select("*").eq("user_id", user.user_id).maybeSingle();
            profileData = data;
        }

        return res.status(200).json({ message: "ตั้งรหัสผ่านสำเร็จ", token, user: { user_id: user.user_id, email: user.email, role: user.role }, profile: profileData });
    } catch (error) {
        return res.status(500).json({ message: "เกิดข้อผิดพลาด" });
    }
};

/* ตรวจสอบข้อมูลเข้าสู่ระบบด้วยอีเมลและรหัสผ่าน */
exports.loginWithPassword = async (req, res) => {
    try {
        const { email, password } = req.body;
        const { data: user } = await supabase.from("users").select("*").eq("email", email).single();
        if (!user) return res.status(404).json({ message: "ไม่พบผู้ใช้งาน" });
        if (!user.password_hash) return res.status(400).json({ message: "บัญชีนี้ยังไม่ได้ตั้งรหัสผ่าน" });

        // ตรวจสอบว่ารหัสผ่านที่กรอกตรงกับค่าแฮชในฐานข้อมูลหรือไม่
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) return res.status(400).json({ message: "รหัสผ่านไม่ถูกต้อง" });

        // สร้าง JWT Token อายุ 7 วัน และดึงข้อมูลโปรไฟล์เจ้าของสัตว์เลี้ยง
        const token = jwt.sign({ user_id: user.user_id, email: user.email, role: user.role }, process.env.JWT_SECRET || "secret", { expiresIn: "7d" });
        let profileData = null;
        if (user.role === "pet_owner") {
            const { data } = await supabase.from("pet_owners").select("*").eq("user_id", user.user_id).maybeSingle();
            profileData = data;
        }

        return res.status(200).json({ message: "เข้าสู่ระบบสำเร็จ", token, user: { user_id: user.user_id, email: user.email, role: user.role }, profile: profileData });
    } catch (error) {
        return res.status(500).json({ message: "เกิดข้อผิดพลาด" });
    }
};

/* เปลี่ยนรหัสผ่านใหม่ (สำหรับผู้ใช้งานที่ผ่านการยืนยันตัวตน) */
exports.changePassword = async (req, res) => {
    try {
        const { email, password } = req.body;
        const { data: user } = await supabase.from("users").select("*").eq("email", email).single();

        if (!user) return res.status(404).json({ message: "ไม่พบผู้ใช้งาน" });

        // เข้ารหัสรหัสผ่านใหม่และบันทึกลงตาราง users
        const salt = await bcrypt.genSalt(10);
        const hashed = await bcrypt.hash(password, salt);

        await supabase.from("users").update({ password_hash: hashed }).eq("user_id", user.user_id);

        return res.status(200).json({ message: "เปลี่ยนรหัสผ่านสำเร็จ" });
    } catch (error) {
        return res.status(500).json({ message: "เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน" });
    }
};