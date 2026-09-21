export const requireTeacher = (req, res, next) => {
  if (req.userRole !== 'teacher') {
    return res.status(403).json({ success: false, error: 'Only teachers can perform this action' });
  }
  next();
};

export const requireStudent = (req, res, next) => {
  if (req.userRole !== 'student') {
    return res.status(403).json({ success: false, error: 'Only students can perform this action' });
  }
  next();
};