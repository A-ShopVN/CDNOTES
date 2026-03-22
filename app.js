import { auth, db } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";

import {
  doc,
  setDoc
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

import Swal from "https://cdn.jsdelivr.net/npm/sweetalert2@11/+esm";


// ===== REGISTER =====
document.querySelector(".sign-up-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  const name = document.getElementById("registerName").value;
  const email = document.getElementById("registerEmail").value;
  const password = document.getElementById("registerPassword").value;

  // chỉ cho gmail
  if (!email.endsWith("@gmail.com")) {
    return Swal.fire("Lỗi", "Chỉ dùng Gmail", "error");
  }

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    await updateProfile(user, {
      displayName: name
    });

    await setDoc(doc(db, "users", user.uid), {
      name,
      email
    });

    Swal.fire("Thành công", "Đăng ký OK", "success");

  } catch (err) {
    console.log(err.code);
    Swal.fire("Lỗi","Email này đã đăng kí rồi", "error");
  }
});


// ===== LOGIN =====
document.querySelector(".sign-in-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("loginEmail").value;
  const password = document.getElementById("loginPassword").value;

  try {
    await signInWithEmailAndPassword(auth, email, password);

    Swal.fire("OK", "Đăng nhập thành công", "success");

    setTimeout(() => {
      window.location.href = "note.html";
    }, 1000);

  } catch (err) {
    console.log(err.code);
    Swal.fire("Lỗi", "Sai tài khoản hoặc mật khẩu", "error");
  }
});


// ===== QUÊN MẬT KHẨU =====
document.getElementById("forgotPassword").addEventListener("click", async (e) => {
  e.preventDefault();

  const { value: email } = await Swal.fire({
    title: "Quên mật khẩu",
    input: "email",
    inputPlaceholder: "Nhập email",
    showCancelButton: true
  });

  if (!email) return;

  try {
  await sendPasswordResetEmail(auth, email);

  Swal.fire({
     icon: "success",
  title: "Yêu cầu đã được xử lý",
  text: "Nếu email tồn tại, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu"
  });

} catch (err) {
  console.log(err.code);

  let message = "Lỗi gửi email";

  if (err.code === "auth/user-not-found") {
    message = "Email này chưa được đăng ký";
  } 
  else if (err.code === "auth/invalid-email") {
    message = "Email không hợp lệ";
  }

  Swal.fire({
    icon: "error",
    title: "Lỗi",
    text: message
  });
}

});
