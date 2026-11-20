const supabase = require("../config/supabase");

/* สร้างคำขอนัดหมายใหม่ (พร้อมตรวจสอบคิวเต็มของสัตวแพทย์และช่วงเวลาก่อนบันทึก) */
exports.bookAppointment = async (req, res) => {
    try {
        const { pet_id, vet_id, appointment_date, appointment_time, type, title, detail, status } = req.body; // รับข้อมูลการจองนัดหมายรวมถึง vet_id

        if (!pet_id || !appointment_date || !appointment_time) {
            return res.status(400).json({ message: "กรุณาระบุข้อมูลสัตว์เลี้ยง วันที่ และเวลาให้ครบถ้วน" });
        }

        // จัดรูปแบบเวลาให้เป็น HH:MM:SS และตัดเอาเฉพาะ HH:MM สำหรับเปรียบเทียบ
        const formattedTime = appointment_time.length === 5 ? `${appointment_time}:00` : appointment_time;
        const targetSlot = formattedTime.substring(0, 5);

        // 1. ดึงจำนวนสัตวแพทย์ทั้งหมดในระบบเพื่อเช็กโควตาสูงสุดต่อช่วงเวลา
        const { count: vetCount, error: vetError } = await supabase
            .from("vets")
            .select("*", { count: "exact", head: true });

        if (vetError) throw vetError;
        const totalVets = (vetCount && vetCount > 0) ? vetCount : 1;

        // 2. ดึงรายการนัดหมายทั้งหมดในวันที่เลือกที่ยังไม่ถูกยกเลิก
        const { data: existingAppts, error: checkError } = await supabase
            .from("appointments")
            .select("appointment_id, appointment_time, vet_id, status")
            .eq("appointment_date", appointment_date)
            .neq("status", "cancelled");

        if (checkError) throw checkError;

        // กรองเฉพาะคิวที่ตรงกับช่วงเวลาที่ต้องการจอง (HH:MM)
        const sameSlotAppts = (existingAppts || []).filter(
            (a) => a.appointment_time && a.appointment_time.substring(0, 5) === targetSlot
        );

        // เช็กกรณีที่ 1: คิวรวมในช่วงเวลานี้เต็มจำนวนสัตวแพทย์ทั้งหมดแล้ว
        if (sameSlotAppts.length >= totalVets) {
            return res.status(409).json({
                message: "ช่วงเวลาดังกล่าวมีผู้จองเต็มจำนวนสัตวแพทย์แล้ว กรุณาเลือกช่วงเวลาอื่น"
            });
        }

        // เช็กกรณีที่ 2: ผู้ใช้ระบุสัตวแพทย์ และสัตวแพทย์ท่านนั้นถูกจองเต็ม ณ เวลานี้แล้ว (1 คน / 1 เคสต่อช่วงเวลา)
        if (vet_id) {
            const isVetBooked = sameSlotAppts.some(
                (a) => a.vet_id !== null && String(a.vet_id) === String(vet_id)
            );
            if (isVetBooked) {
                return res.status(409).json({
                    message: "สัตวแพทย์ท่านนี้ถูกจองเต็ม ณ วันและเวลาดังกล่าวแล้ว กรุณาเลือกสัตวแพทย์ท่านอื่นหรือเปลี่ยนเวลา"
                });
            }
        }

        // 3. บันทึกรายการนัดหมายใหม่ลงในตาราง appointments
        const { data, error: insertError } = await supabase.from("appointments").insert([{
            pet_id: pet_id,
            vet_id: vet_id || null, // บันทึกรหัสสัตวแพทย์ที่เลือก (หากไม่ระบุจะเป็น null)
            appointment_date: appointment_date,
            appointment_time: formattedTime,
            type: type || 'Appointment',
            title: title || 'Health Checkup',
            detail: detail || '',
            status: status || 'pending' // ตั้งสถานะเริ่มต้นเป็นรออนุมัติ (pending)
        }]).select();

        if (insertError) throw insertError;

        return res.status(201).json({ message: "สร้างการนัดหมายสำเร็จ", data });
    } catch (error) {
        console.error("Booking Error:", error);
        return res.status(500).json({ message: "เกิดข้อผิดพลาดจากเซิร์ฟเวอร์" });
    }
};

/* ดึงประวัติการนัดหมายทั้งหมดของสัตว์เลี้ยงของเจ้าของ */
exports.getHistory = async (req, res) => {
    try {
        const { ownerId } = req.params; // รับรหัสเจ้าของสัตว์เลี้ยง
        if (!ownerId) return res.status(400).json({ message: "ไม่พบรหัสเจ้าของสัตว์เลี้ยง" });

        const FIXED_CLINIC_ID = 2; // รหัสคลินิกหลักของระบบ

        // ค้นหารหัสสัตว์เลี้ยงทั้งหมดที่เป็นของเจ้าของคนนี้
        const { data: pets, error: petsError } = await supabase
            .from("pets")
            .select("pet_id")
            .eq("pet_owner_id", ownerId);

        if (petsError) throw petsError;
        if (!pets || pets.length === 0) return res.status(200).json([]); // คืนค่าอาเรย์ว่างหากยังไม่มีสัตว์เลี้ยง

        const petIds = pets.map(pet => pet.pet_id); // รวมรหัสสัตว์เลี้ยงเป็นอาเรย์

        // ดึงรายการนัดหมายทั้งหมดของสัตว์เลี้ยงกลุ่มนี้ เรียงจากวันเวลาล่าสุด
        const { data: appointments, error } = await supabase
            .from("appointments")
            .select("*, pets(pet_name, animal_type)")
            .in("pet_id", petIds)
            .order("appointment_date", { ascending: false })
            .order("appointment_time", { ascending: false });

        if (error) throw error;

        // ดึงชื่อและเบอร์ติดต่อของคลินิกมาแนบกับรายการนัดหมาย
        const { data: clinicData } = await supabase
            .from("clinics")
            .select("clinic_name, phone")
            .eq("clinic_id", FIXED_CLINIC_ID)
            .single();

        const enrichedData = appointments.map(item => ({
            ...item,
            clinics: {
                clinic_name: clinicData?.clinic_name || 'คลินิกรักษาสัตว์',
                phone: clinicData?.phone || ''
            }
        }));

        return res.status(200).json(enrichedData);
    } catch (error) {
        console.error("Get History Error:", error);
        return res.status(500).json({ message: "เกิดข้อผิดพลาดในการดึงประวัติ" });
    }
};

/* ดึงรายละเอียดการนัดหมายตามรหัสการนัดหมาย (ID) */
exports.getAppointmentById = async (req, res) => {
    try {
        const { id } = req.params; // รับรหัสการนัดหมาย
        const FIXED_CLINIC_ID = 2;

        // ดึงข้อมูลนัดหมาย สัตว์เลี้ยง และสัตวแพทย์
        const { data: appointment, error: appError } = await supabase
            .from("appointments")
            .select(`
                *,
                pets(pet_name, animal_type),
                vets(first_name, last_name, profile_image_url)
            `)
            .eq("appointment_id", id)
            .single();

        if (appError) throw appError;
        if (!appointment) return res.status(404).json({ message: "ไม่พบข้อมูลการนัดหมายนี้" });

        // ดึงข้อมูลเจ้าหน้าที่ผู้บันทึกจาก visit_records (ถ้ามี)
        let staffData = null;
        const { data: visitRow } = await supabase
            .from("visit_records")
            .select("clinic_staff(first_name, last_name, profile_image_url)")
            .eq("appointment_id", id)
            .maybeSingle();

        if (visitRow?.clinic_staff) {
            staffData = visitRow.clinic_staff;
        }

        // ดึงข้อมูลคลินิก
        const { data: clinicData } = await supabase
            .from("clinics")
            .select("clinic_name, phone")
            .eq("clinic_id", FIXED_CLINIC_ID)
            .single();

        // แนบข้อมูลคลินิกและเจ้าหน้าที่เข้ากับออบเจ็กต์นัดหมาย
        appointment.clinics = {
            clinic_name: clinicData?.clinic_name || 'คลินิกรักษาสัตว์',
            phone: clinicData?.phone || ''
        };
        appointment.clinic_staff = staffData;

        return res.status(200).json(appointment);
    } catch (error) {
        console.error("Get Detail Error:", error);
        return res.status(500).json({ message: "เกิดข้อผิดพลาดจากเซิร์ฟเวอร์", error: error.message });
    }
};

/* ดึงรายการนัดหมายและรายชื่อสัตวแพทย์ตามคลินิกและวันที่ เพื่อเช็กคิวที่ไม่ว่างรายบุคคลและรายช่วงเวลา */
exports.getAppointmentsByClinicAndDate = async (req, res) => {
    try {
        const { clinicId, date } = req.params; // รับรหัสคลินิกและวันที่ต้องการตรวจสอบคิว

        // ดึงรายชื่อสัตวแพทย์ทั้งหมดในระบบ (เพื่อนำไปเช็กคิวรายคนในหน้าแอป)
        const { data: vets, error: vetError } = await supabase
            .from("vets")
            .select("vet_id, first_name, last_name, profile_image_url");

        if (vetError) throw vetError;
        const totalVets = (vets && vets.length > 0) ? vets.length : 1;

        // ดึงรายการนัดหมายในวันที่ระบุที่ยังไม่ถูกยกเลิก (รวม vet_id ของแต่ละคิว)
        const { data: appointments, error: apptError } = await supabase
            .from("appointments")
            .select(`
                appointment_id,
                appointment_date,
                appointment_time,
                vet_id,
                status
            `)
            .eq("appointment_date", date)
            .neq("status", "cancelled");

        if (apptError) throw apptError;

        return res.status(200).json({
            totalVets,
            vets: vets || [],
            appointments: appointments || []
        });
    } catch (error) {
        console.error("Get Appointments By Date Error:", error);
        return res.status(500).json({ message: "เกิดข้อผิดพลาดในการดึงข้อมูลนัดหมาย" });
    }
};

/* ยกเลิกการนัดหมายโดยเจ้าของสัตว์เลี้ยง */
exports.cancelAppointment = async (req, res) => {
    try {
        const { id } = req.params; // รหัสนัดหมายที่ต้องการยกเลิก
        const { status_detail } = req.body; // เหตุผลการยกเลิกนัดหมาย

        // อัปเดตสถานะเป็น cancelled พร้อมบันทึกเหตุผล
        const { data, error } = await supabase
            .from("appointments")
            .update({
                status: 'cancelled',
                status_detail: status_detail || 'เจ้าของสัตว์เลี้ยงยกเลิกนัดหมายเอง'
            })
            .eq("appointment_id", id)
            .select()
            .single();

        if (error) throw error;

        return res.status(200).json({ message: "ยกเลิกนัดหมายสำเร็จ", data });
    } catch (error) {
        console.error("Cancel Appointment Error:", error);
        return res.status(500).json({ message: "เกิดข้อผิดพลาดในการยกเลิกนัดหมาย" });
    }
};
/* เจ้าของสัตว์เลี้ยงกดยืนยันรับวัน/เวลาใหม่ที่คลินิกขอเลื่อน */
exports.confirmReschedule = async (req, res) => {
    try {
        const { id } = req.params;

        // ดึงข้อความ status_detail เดิมมาก่อน เพื่อเก็บประวัติเหตุผลการเลื่อนของคลินิกไว้
        const { data: currentAppt, error: fetchError } = await supabase
            .from("appointments")
            .select("status_detail")
            .eq("appointment_id", id)
            .single();

        if (fetchError) throw fetchError;

        const oldDetail = currentAppt?.status_detail
            ? `${currentAppt.status_detail.trim()} `
            : 'คลินิกขอเลื่อนวัน/เวลานัดหมาย ';

        const updatedDetail = oldDetail.endsWith('(เจ้าของยืนยันเวลาใหม่แล้ว)')
            ? oldDetail
            : `${oldDetail}(เจ้าของยืนยันเวลาใหม่แล้ว)`;

        const { data, error } = await supabase
            .from("appointments")
            .update({
                status: 'confirmed',
                status_detail: updatedDetail
            })
            .eq("appointment_id", id)
            .select()
            .single();

        if (error) throw error;

        return res.status(200).json({ message: "ยืนยันเวลานัดหมายใหม่สำเร็จ", data });
    } catch (error) {
        console.error("Confirm Reschedule Error:", error);
        return res.status(500).json({ message: "เกิดข้อผิดพลาดในการยืนยันเวลานัดหมาย" });
    }
};