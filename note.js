import { auth, db } from "./firebase.js";
import { 
  onAuthStateChanged, 
  signOut, 
  updateProfile,
  updatePassword // <--- Thêm hàm này vào
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import { 
  collection, 
  addDoc, 
  updateDoc, 
  onSnapshot, 
  query, 
  where, 
  orderBy, 
  deleteDoc, 
  doc, 
  serverTimestamp,
  setDoc // <--- Thêm cái này vào
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import Swal from "https://cdn.jsdelivr.net/npm/sweetalert2@11/+esm";

let currentUser = null;

onAuthStateChanged(auth, (user) => {
  if (user) {
    currentUser = user;
    loadAllNotes(); 
    loadTransactions(); 

    // --- CODE MỚI: Đổ dữ liệu vào Tab Profile ---
    const displayName = user.displayName || "Người dùng ẩn danh";
    document.getElementById("profileEmail").value = user.email;
    document.getElementById("profileName").value = user.displayName || "";
    document.getElementById("profileDisplayName").innerText = displayName;
    document.getElementById("profileAvatar").innerText = displayName.charAt(0); // Lấy chữ cái đầu làm Avatar
    // --------------------------------------------

  } else {
    window.location.href = "index.html";
  }
});

// Đăng xuất
document.getElementById("logoutBtn").addEventListener("click", async () => {
  await signOut(auth);
});

// THÊM & CẬP NHẬT GHI CHÚ
document.getElementById("noteForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  
  const id = document.getElementById("editNoteId").value;
  const tag = document.getElementById("noteTag").value;
  const title = document.getElementById("noteTitle").value;
  const content = document.getElementById("noteContent").value;

  if (!currentUser) return;

  try {
    if (id) {
      // Chế độ Cập nhật (Edit)
      await updateDoc(doc(db, "notes", id), { tag, title, content, updatedAt: serverTimestamp() });
      Swal.fire({ icon: 'success', title: 'Đã cập nhật!', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
    } else {
      // Chế độ Tạo mới
      await addDoc(collection(db, "notes"), {
        uid: currentUser.uid,
        tag: tag,
        title: title,
        content: content,
        isFavorite: false,
        isTrashed: false,
        createdAt: serverTimestamp()
      });
      Swal.fire({ icon: 'success', title: 'Đã thêm ghi chú', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
    }
    
    window.closeNoteModal(); // Gọi hàm bên HTML để đóng popup

  } catch (error) {
    console.error("Lỗi: ", error);
    Swal.fire("Lỗi", "Không thể lưu dữ liệu", "error");
  }
});

// LOAD DỮ LIỆU THỜI GIAN THỰC (Phân bổ vào 3 container)
function loadAllNotes() {
  const q = query(collection(db, "notes"), where("uid", "==", currentUser.uid), orderBy("createdAt", "desc"));

  onSnapshot(q, (snapshot) => {
    const notesContainer = document.getElementById("notesContainer");
    const favContainer = document.getElementById("favoritesContainer");
    const trashContainer = document.getElementById("trashContainer");

    notesContainer.innerHTML = ""; favContainer.innerHTML = ""; trashContainer.innerHTML = "";

    snapshot.forEach((docSnap) => {
      const note = docSnap.data();
      const id = docSnap.id;
      
      const cardHTML = buildCardHTML(id, note);

      // Phân loại render vào các Tab
      if (note.isTrashed) {
        trashContainer.insertAdjacentHTML('beforeend', cardHTML);
      } else {
        notesContainer.insertAdjacentHTML('beforeend', cardHTML);
        if (note.isFavorite) {
          favContainer.insertAdjacentHTML('beforeend', cardHTML);
        }
      }
    });

    attachCardEvents(); // Gán sự kiện sau khi render xong
  });
}

// XÂY DỰNG HTML CHO TỪNG CARD
function buildCardHTML(id, note) {
  // Nếu đang ở thùng rác, hiện nút Restore (Khôi phục) và nút Xóa vĩnh viễn
  if (note.isTrashed) {
    return `
      <div class="card">
        <span class="card-tag">${escapeHTML(note.tag)}</span>
        <h3 class="card-title">${escapeHTML(note.title)}</h3>
        <p class="card-content">${escapeHTML(note.content)}</p>
        <div class="card-actions">
          <button class="icon-btn restore" data-action="restore" data-id="${id}" title="Khôi phục"><i class="fa-solid fa-trash-arrow-up"></i></button>
          <button class="icon-btn trash" data-action="hard-delete" data-id="${id}" title="Xóa vĩnh viễn"><i class="fa-solid fa-xmark"></i></button>
        </div>
      </div>
    `;
  }

  // Card bình thường (Có thể Click mở Modal)
  return `
    <div class="card" onclick="openNoteModal('${id}', '${escapeHTML(note.tag)}', '${escapeHTML(note.title)}', '${escapeHTML(note.content).replace(/\n/g, '\\n')}')">
      <span class="card-tag">${escapeHTML(note.tag)}</span>
      <h3 class="card-title">${escapeHTML(note.title)}</h3>
      <p class="card-content">${escapeHTML(note.content)}</p>
      <div class="card-actions" onclick="event.stopPropagation()"> <!-- Ngăn sự kiện click vào card khi bấm icon -->
        <button class="icon-btn star ${note.isFavorite ? 'active' : ''}" data-action="toggle-fav" data-id="${id}" data-fav="${note.isFavorite}">
          <i class="fa-solid fa-star"></i>
        </button>
        <button class="icon-btn trash" data-action="soft-delete" data-id="${id}">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    </div>
  `;
}

// GẮN SỰ KIỆN CHO CÁC NÚT (Tim, Xóa, Khôi phục)
function attachCardEvents() {
  document.querySelectorAll('.icon-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const action = btn.getAttribute('data-action');
      const id = btn.getAttribute('data-id');
      const noteRef = doc(db, "notes", id);

      if (action === 'toggle-fav') {
        const currentFav = btn.getAttribute('data-fav') === 'true';
        await updateDoc(noteRef, { isFavorite: !currentFav });
      } 
      
      else if (action === 'soft-delete') {
        // Chuyển vào thùng rác
        await updateDoc(noteRef, { isTrashed: true, isFavorite: false });
        Swal.fire({ icon: 'info', title: 'Đã chuyển vào thùng rác', toast: true, position: 'bottom-end', showConfirmButton: false, timer: 1500 });
      }

      else if (action === 'restore') {
        // Khôi phục từ thùng rác
        await updateDoc(noteRef, { isTrashed: false });
        Swal.fire({ icon: 'success', title: 'Đã khôi phục', toast: true, position: 'bottom-end', showConfirmButton: false, timer: 1500 });
      }

      else if (action === 'hard-delete') {
        // Xóa vĩnh viễn
        Swal.fire({
          title: 'Xóa vĩnh viễn?', text: "Hành động này không thể hoàn tác!", icon: 'warning',
          showCancelButton: true, confirmButtonColor: '#ff4d4d', confirmButtonText: 'Xóa luôn!'
        }).then(async (result) => {
          if (result.isConfirmed) {
            await deleteDoc(noteRef);
          }
        });
      }
    });
  });
}

function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag));
}


// ==========================================
// LOGIC QUẢN LÝ TIỀN
// ==========================================

// THÊM GIAO DỊCH
document.getElementById("moneyForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;

  const type = document.getElementById("transType").value;
  const amount = document.getElementById("transAmount").value;
  const note = document.getElementById("transNote").value;

  try {
    await addDoc(collection(db, "transactions"), {
      uid: currentUser.uid,
      type: type,
      amount: Number(amount),
      note: note,
      createdAt: serverTimestamp()
    });

    Swal.fire({ icon: 'success', title: 'Đã lưu giao dịch', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
    window.closeMoneyModal();
  } catch (error) {
    console.error("Lỗi: ", error);
    Swal.fire("Lỗi", "Không thể lưu dữ liệu", "error");
  }
});

// LOAD VÀ TÍNH TOÁN TIỀN THỜI GIAN THỰC
function loadTransactions() {
  const q = query(collection(db, "transactions"), where("uid", "==", currentUser.uid), orderBy("createdAt", "desc"));

  onSnapshot(q, (snapshot) => {
    const container = document.getElementById("transactionsContainer");
    container.innerHTML = "";

    let totalIncome = 0;
    let totalExpense = 0;

    if (snapshot.empty) {
      container.innerHTML = `<p style="text-align: center; color: #aaa; margin-top: 2rem;">Chưa có giao dịch nào.</p>`;
    }

    snapshot.forEach((docSnap) => {
      const trans = docSnap.data();
      const id = docSnap.id;
      const amount = Number(trans.amount);

      // Cộng dồn tiền
      if (trans.type === 'income') totalIncome += amount;
      else totalExpense += amount;

      // Xử lý ngày tháng an toàn
      const dateStr = trans.createdAt ? trans.createdAt.toDate().toLocaleDateString('vi-VN', { hour: '2-digit', minute:'2-digit' }) : 'Vừa xong';
      const isIncome = trans.type === 'income';

      const itemHTML = `
        <div class="transaction-item ${trans.type}">
          <div class="trans-info">
            <h4>${escapeHTML(trans.note)}</h4>
            <span>${dateStr}</span>
          </div>
          <div class="trans-amount ${trans.type}">
            ${isIncome ? '+' : '-'}${amount.toLocaleString('vi-VN')} đ
            <button class="delete-trans-btn" data-id="${id}"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
      `;
      container.insertAdjacentHTML('beforeend', itemHTML);
    });

    // Cập nhật lên thẻ thống kê
    document.getElementById("totalIncome").innerText = totalIncome.toLocaleString('vi-VN') + ' đ';
    document.getElementById("totalExpense").innerText = totalExpense.toLocaleString('vi-VN') + ' đ';
    document.getElementById("totalBalance").innerText = (totalIncome - totalExpense).toLocaleString('vi-VN') + ' đ';

    // Gắn sự kiện Xóa
    document.querySelectorAll('.delete-trans-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = btn.getAttribute('data-id');
        const confirm = await Swal.fire({
          title: 'Xóa giao dịch này?', icon: 'warning', showCancelButton: true, confirmButtonColor: '#ff4d4d', confirmButtonText: 'Xóa'
        });
        if(confirm.isConfirmed) {
            await deleteDoc(doc(db, "transactions", id));
        }
      });
    });
  });
}


// ==========================================
// LOGIC CẬP NHẬT PROFILE
// ==========================================
document.getElementById("profileForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const newName = document.getElementById("profileName").value;

  try {
    // Cập nhật tên trên Firebase Auth
    await updateProfile(currentUser, {
      displayName: newName
    });

    // Cập nhật tên trong bảng users của Firestore
    await setDoc(doc(db, "users", currentUser.uid), {
      name: newName
    }, { merge: true });

    // Cập nhật lại giao diện ngay lập tức
    document.getElementById("profileDisplayName").innerText = newName;
    document.getElementById("profileAvatar").innerText = newName.charAt(0).toUpperCase();

    Swal.fire({ icon: 'success', title: 'Đã cập nhật hồ sơ!', toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });

  } catch (error) {
    console.error("Lỗi cập nhật profile:", error);
    Swal.fire("Lỗi", "Không thể cập nhật hồ sơ. Thử tải lại trang!", "error");
  }
});


// ==========================================
// LOGIC ĐỔI MẬT KHẨU (BẢN CẬP NHẬT)
// ==========================================
const passwordForm = document.getElementById("passwordForm");

if (passwordForm) {
  passwordForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    
    const newPass = document.getElementById("newPassword").value;
    const confirmPass = document.getElementById("confirmPassword").value;

    if (newPass !== confirmPass) {
      return Swal.fire("Lỗi", "Mật khẩu xác nhận không khớp!", "error");
    }

    if (newPass.length < 6) {
      return Swal.fire("Lỗi", "Mật khẩu phải có ít nhất 6 ký tự!", "warning");
    }

    // Hiển thị loading để người dùng biết app đang xử lý
    Swal.fire({
      title: 'Đang xử lý...',
      didOpen: () => { Swal.showLoading() },
      allowOutsideClick: false
    });

    try {
      await updatePassword(currentUser, newPass);
      
      Swal.fire({
        icon: "success",
        title: "Thành công",
        text: "Mật khẩu của bạn đã được cập nhật!",
      });
      passwordForm.reset();

    } catch (error) {
      console.error("Lỗi chi tiết từ Firebase:", error.code, error.message);
      
      let message = "Không thể đổi mật khẩu lúc này.";
      
      if (error.code === 'auth/requires-recent-login') {
        message = "Vì lý do bảo mật, bạn cần Đăng xuất và Đăng nhập lại để thực hiện việc đổi mật khẩu.";
      } else if (error.code === 'auth/weak-password') {
        message = "Mật khẩu quá yếu, vui lòng thử lại.";
      }

      Swal.fire("Lỗi", message, "error");
    }
  });
}





